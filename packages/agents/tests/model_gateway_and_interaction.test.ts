import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AgUiStreamController,
  AsyncBatchInferenceQueue,
  ClientCapabilityNegotiator,
  GenerativeUiValidator,
  MockModelProviderAdapter,
  MockRealtimeSpeechAdapter,
  MockSttAdapter,
  MockTtsAdapter,
  NormalizedModelGateway,
  OpenAiCompatibleProviderAdapter,
  SemanticTurnDetector,
  VoiceSessionController,
  WebRtcSfuRoomAdapter,
} from "../dist/index.js";

import type { FailoverEvent } from "../dist/index.js";

void describe("Plane 2 & Plane 3: Model Gateway, AG-UI, Generative UI, and Real-Time Voice (Sections 3.2 & 3.3)", () => {
  void it("enforces pinned snapshots, strips thinking signatures & extensions on cross-provider failover, runs batch lane, and enforces BUDGET_EXCEEDED", async () => {
    const failovers: FailoverEvent[] = [];
    const gateway = new NormalizedModelGateway({
      onFailover: (event) => {
        failovers.push(event);
      },
    });

    // Rolling aliases rejected
    const badProfile = gateway.profiles.registerProfile("bad-rolling", [
      {
        endpointId: "ep-rolling",
        providerId: "p1",
        modelFamily: "fam-a",
        snapshotId: "frontier-latest",
        region: "us-central1",
        zdrCertified: true,
        supportsReasoning: true,
        supportsPromptCaching: true,
        supportsBatch: true,
        supportedExtensions: [],
        pricing: {
          inputPerMillionUsd: 1,
          cachedInputPerMillionUsd: 0.25,
          reasoningPerMillionUsd: 2,
          audioPerMillionUsd: 2,
          outputPerMillionUsd: 2,
        },
      },
    ]);
    assert.equal(badProfile.ok, false);

    const primary = new MockModelProviderAdapter({ providerId: "vendor-a", modelFamily: "fam-a" });
    const secondary = new MockModelProviderAdapter({
      providerId: "vendor-b",
      modelFamily: "fam-b",
    });
    gateway.registerAdapter(primary);
    gateway.registerAdapter(secondary);

    const pricing = {
      inputPerMillionUsd: 5,
      cachedInputPerMillionUsd: 1,
      reasoningPerMillionUsd: 10,
      audioPerMillionUsd: 10,
      outputPerMillionUsd: 15,
    };
    gateway.profiles.registerProfile("reasoning-frontier", [
      {
        endpointId: "a-us",
        providerId: "vendor-a",
        modelFamily: "fam-a",
        snapshotId: "model-a-2026-06-15",
        region: "us-central1",
        zdrCertified: true,
        supportsReasoning: true,
        supportsPromptCaching: true,
        supportsBatch: true,
        supportedExtensions: ["vendor_a_knob"],
        pricing,
      },
      {
        endpointId: "b-us",
        providerId: "vendor-b",
        modelFamily: "fam-b",
        snapshotId: "model-b-2026-07-01",
        region: "us-east4",
        zdrCertified: true,
        supportsReasoning: true,
        supportsPromptCaching: true,
        supportsBatch: true,
        supportedExtensions: [],
        pricing,
      },
    ]);

    primary.setFault({ httpStatus: 429 });
    const chunks = [];
    for await (const chunk of gateway.invoke(
      {
        runId: "run-fo-1",
        tenantId: "tenant-1",
        capabilityProfile: "reasoning-frontier",
        messages: [
          {
            role: "assistant",
            content: [
              {
                type: "thinking",
                summary: "step 1",
                thinkingSignature: "sig_vendor_a",
                providerFamily: "fam-a",
              },
            ],
          },
          { role: "user", content: [{ type: "text", text: "Continue analysis" }] },
        ],
        reasoning: { effort: "high", maxThinkingTokens: 4000, returnThinkingSummary: true },
        providerExtensions: { vendor_a_knob: 42 },
        maxCostRemainingUsd: 2,
      },
      new AbortController().signal,
    )) {
      chunks.push(chunk);
    }

    assert.ok(chunks.some((chunk) => chunk.providerId === "vendor-b"));
    assert.equal(failovers.length, 1);
    const firstFailover = failovers[0];
    assert.ok(firstFailover !== undefined);
    assert.equal(firstFailover.strippedThinkingSignatures, true);
    assert.deepEqual(firstFailover.strippedExtensions, ["vendor_a_knob"]);

    // Verify BUDGET_EXCEEDED error when remaining budget is 0
    const budgetChunks = [];
    for await (const chunk of gateway.invoke(
      {
        runId: "run-budget-0",
        tenantId: "tenant-1",
        capabilityProfile: "reasoning-frontier",
        messages: [{ role: "user", content: [{ type: "text", text: "Hello" }] }],
        maxCostRemainingUsd: 0,
      },
      new AbortController().signal,
    )) {
      budgetChunks.push(chunk);
    }
    assert.equal(budgetChunks[0]?.errorCode, "BUDGET_EXCEEDED");

    // Batch inference lane applies discount
    const batchQueue = new AsyncBatchInferenceQueue({ gateway, discountFactor: 0.5 });
    const job = batchQueue.enqueue({
      tenantId: "tenant-1",
      profile: "reasoning-frontier",
      requests: [
        {
          runId: "batch-1",
          tenantId: "tenant-1",
          capabilityProfile: "reasoning-frontier",
          messages: [{ role: "user", content: [{ type: "text", text: "Offline eval item" }] }],
          maxCostRemainingUsd: 1,
        },
      ],
    });
    const completed = await batchQueue.processJob(job.jobId);
    assert.equal(completed.status, "completed");
    assert.equal(completed.results?.length, 1);

    // OpenAI-compatible HTTP adapter translates canonical IR cleanly with injectable fetch
    const openAiAdapter = new OpenAiCompatibleProviderAdapter({
      providerId: "vllm-selfhosted",
      modelFamily: "open-weight",
      baseUrl: "https://vllm.internal",
      getAuthHeader: async () => {
        await Promise.resolve();
        return "Bearer ephemeral";
      },
      fetchImpl: async () => {
        await Promise.resolve();
        return Response.json({
          choices: [{ message: { content: "vLLM response" } }],
          usage: { prompt_tokens: 12, completion_tokens: 6 },
        });
      },
    });
    const openAiChunks = [];
    for await (const chunk of openAiAdapter.invokeStream(
      {
        endpointId: "vllm-1",
        providerId: "vllm-selfhosted",
        modelFamily: "open-weight",
        snapshotId: "llama-4-2026-06-01",
        region: "us-central1",
        zdrCertified: true,
        supportsReasoning: true,
        supportsPromptCaching: false,
        supportsBatch: false,
        supportedExtensions: [],
        pricing,
      },
      {
        runId: "vllm-run",
        tenantId: "tenant-1",
        capabilityProfile: "reasoning-frontier",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi vLLM" }] }],
        maxCostRemainingUsd: 1,
      },
      new AbortController().signal,
    )) {
      openAiChunks.push(chunk);
    }
    assert.ok(openAiChunks.some((chunk) => chunk.textDelta === "vLLM response"));
  });

  void it("streams AG-UI events, blocks unsafe generative UI XSS, degrades modalities gracefully, and supports WebRTC voice barge-in", async () => {
    const agUi = new AgUiStreamController();
    const receivedActions: string[] = [];
    agUi.subscribeUserActions((action) => {
      receivedActions.push(action.actionType);
    });
    agUi.emitStateDelta("run-ui-1", [{ op: "add", path: "/step", value: 1 }]);
    agUi.dispatchUserAction({
      actionType: "APPROVAL_RESPONSE",
      runId: "run-ui-1",
      actorUserId: "alice",
      payload: { approved: true },
      timestampMs: Date.now(),
    });
    assert.equal(agUi.getEvents("run-ui-1").length, 1);
    assert.deepEqual(receivedActions, ["APPROVAL_RESPONSE"]);

    // Unsafe raw HTML/JS rejected
    const badUi = GenerativeUiValidator.validate({
      format: "a2ui",
      version: "1.0",
      root: { component: "Card", props: { title: "<script>alert(1)</script>" } },
    });
    assert.equal(badUi.ok, false);

    // Graceful Markdown fallback when client lacks A2UI support
    const fallback = ClientCapabilityNegotiator.negotiateUiPayload(
      {
        format: "a2ui",
        version: "1.0",
        root: { component: "Card", props: { title: "Incident Summary", summary: "All clear." } },
      },
      { supportsAudio: false, supportsVideo: false, supportedUiSpecs: [], supportsMarkdown: true },
    );
    assert.equal(fallback.mode, "markdown-fallback");
    assert.equal(
      ClientCapabilityNegotiator.negotiateVoiceMode("cascaded", {
        supportsAudio: false,
        supportsVideo: false,
        supportedUiSpecs: [],
        supportsMarkdown: true,
      }),
      "text-fallback",
    );

    // WebRTC SFU room preserves human call across agent worker crash/reconnect
    const room = new WebRtcSfuRoomAdapter({ roomId: "inc-42", sipEnabled: true });
    room.join("human-caller-1", "human");
    room.join("worker-1", "agent-worker");
    const reconnect = room.simulateWorkerCrashAndReconnect("worker-1", "worker-2");
    assert.equal(reconnect.humanCallPreserved, true);
    assert.equal(reconnect.reconnectCount, 1);

    // Semantic turn detection distinguishes pause from completion
    const detector = new SemanticTurnDetector(400);
    const pauseResult = detector.evaluateTurnEnd(
      [
        { sequence: 1, timestampMs: 100, isSpeech: true, energyDb: -10 },
        { sequence: 2, timestampMs: 600, isSpeech: false, energyDb: -60 },
      ],
      "Can you check the database and",
    );
    assert.equal(pauseResult.isEndOfTurn, false);
    assert.equal(pauseResult.reason, "natural_pause");

    const doneResult = detector.evaluateTurnEnd(
      [
        { sequence: 1, timestampMs: 100, isSpeech: true, energyDb: -10 },
        { sequence: 2, timestampMs: 600, isSpeech: false, energyDb: -60 },
      ],
      "Can you check the database latency?",
    );
    assert.equal(doneResult.isEndOfTurn, true);

    // Cascaded & native S2S voice pipelines + barge-in context truncation
    const gw = new NormalizedModelGateway();
    gw.registerAdapter(new MockModelProviderAdapter({ providerId: "p-v", modelFamily: "f-v" }));
    gw.profiles.registerProfile("fast-extract", [
      {
        endpointId: "v-1",
        providerId: "p-v",
        modelFamily: "f-v",
        snapshotId: "fast-2026-06-01",
        region: "us-central1",
        zdrCertified: true,
        supportsReasoning: false,
        supportsPromptCaching: false,
        supportsBatch: false,
        supportedExtensions: [],
        pricing: {
          inputPerMillionUsd: 0.1,
          cachedInputPerMillionUsd: 0.1,
          reasoningPerMillionUsd: 0,
          audioPerMillionUsd: 1,
          outputPerMillionUsd: 0.2,
        },
      },
    ]);

    const cascaded = new VoiceSessionController({
      architecture: "cascaded",
      stt: new MockSttAdapter("stt-v2", 1),
      tts: new MockTtsAdapter("tts-v1", 1, 1),
      modelGateway: gw,
    });
    const turn = await cascaded.processVoiceTurn({
      runId: "v-run-1",
      tenantId: "tenant-1",
      capabilityProfile: "fast-extract",
      frames: [
        { sequence: 1, timestampMs: 100, isSpeech: true, energyDb: -10, transcriptHint: "Status" },
      ],
      bargeInAfterChunkIndex: 1,
    });
    assert.equal(turn.interrupted, true);
    assert.ok((turn.bargeInCancelMs ?? 999) <= 150);
    assert.equal(cascaded.getComplianceAudioLog().length, 2);

    const native = new VoiceSessionController({
      architecture: "native-speech-to-speech",
      realtimeAdapter: new MockRealtimeSpeechAdapter("speech-realtime", 1, 1),
    });
    const nativeTurn = await native.processVoiceTurn({
      runId: "v-run-2",
      tenantId: "tenant-1",
      capabilityProfile: "speech-realtime",
      frames: [
        { sequence: 1, timestampMs: 100, isSpeech: true, energyDb: -10, transcriptHint: "Hello" },
      ],
    });
    assert.ok(nativeTurn.timeToFirstAudioMs <= 350);
  });
});
