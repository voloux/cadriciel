import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { AgentsCliRunner, createLocalAgentPlatform, OtelWeaverValidator } from "../dist/index.js";

import type { AgentSpecManifest } from "../dist/index.js";

void describe("Plane 8 & Operations: Observability, Eval, Governed Self-Improvement, FinOps, Replay, and CLI (Sections 3.9 & 3.10)", () => {
  void it("validates OTel GenAI spans, runs 6-dimension evaluation with independent judge family, and gates offline self-improvement with canary rollback", async () => {
    const platform = createLocalAgentPlatform({ captureRawPayloads: true });
    const manifest: AgentSpecManifest = {
      apiVersion: "agentplatform.io/v1",
      kind: "AgentSpec",
      metadata: {
        name: "eval-ops-agent",
        version: "1.0.0",
        owner: "platform-eng",
        costCenter: "cc-3000",
        compliance: {
          euAiActRiskTier: "limited",
          disclosureRequired: true,
          c2paMarkingEnabled: false,
          dataResidencyRegions: ["us-central1", "us-east4"],
          zdrProvidersOnly: true,
        },
      },
      spec: {
        archetype: "autonomous-execution",
        runtime: { executionPath: "durable", maxSteps: 5, maxWallClockSeconds: 60, maxCostUsd: 2 },
        modelPolicy: { capabilityProfile: "reasoning-frontier" },
        instructions: { systemPromptRef: "prompts/ops@sha256:abcdef123456" },
        governance: {
          nhiIdentity: "spiffe://corp.local/ns/ops/agent/eval",
          policyBundleRef: "policies/ops@sha256:abcdef123456",
          humanApprovalRequiredFor: ["destructive"],
          piiRedactionMode: "strict",
          auditRetentionDays: 365,
        },
      },
    };

    const runRes = await platform.executionEngine.execute({
      manifest,
      callerPrincipal: {
        tenantId: "tenant-ops",
        userId: "bob",
        groups: ["ops"],
        roles: ["engineer"],
        scopes: ["read"],
      },
      userPrompt: "Analyze outage for contact bob@example.com with SSN 123-45-6789.",
    });
    assert.equal(runRes.status, "completed");

    // Weaver validates zero schema violations and zero leaked secrets
    const weaver = OtelWeaverValidator.validate(
      platform.tracer.getSpans(),
      platform.tracer.getMetrics(),
    );
    assert.equal(weaver.passed, true);

    // Same-family judge rejected to prevent self-preference bias
    const biasedEval = await platform.evaluator.evaluate({
      trajectory: runRes.trajectory,
      llmJudge: {
        judgeModelFamily: runRes.trajectory.modelFamily,
        score: async () => {
          await Promise.resolve();
          return 1;
        },
      },
    });
    assert.equal(biasedEval.ok, false);

    // Independent judge family + all 4 grader classes succeed
    const independentEval = await platform.evaluator.evaluate({
      trajectory: runRes.trajectory,
      deterministicAssert: (traj) => traj.status === "completed",
      sandboxUnitTestRunner: async () => {
        await Promise.resolve();
        return true;
      },
      referenceToolSequence: [],
      llmJudge: {
        judgeModelFamily: "independent-judge-family",
        score: async () => {
          await Promise.resolve();
          return 0.95;
        },
      },
    });
    assert.equal(independentEval.ok, true);
    assert.equal(independentEval.value.overallPass, true);

    // Governed self-improvement blocks live mutation, gates offline diff, and rolls back regressed canary
    assert.equal(platform.improvementEngine.rejectLiveSelfMutation().ok, false);
    const diffRes = platform.improvementEngine.generateCandidateDiff({
      targetSurface: "routing-weights",
      summary: "Shift routine extract turns to fast-extract",
      diffPatch: { fastExtractThreshold: 0.9 },
      sourceRunIds: [runRes.runId],
    });
    assert.equal(diffRes.ok, true);
    const baselineFail = { ...independentEval.value, overallPass: false, taskCompletion: 0.5 };
    const staged = platform.improvementEngine.evaluateAndStageCanary({
      candidateId: diffRes.value.candidateId,
      baselineReports: [baselineFail],
      candidateReports: [independentEval.value],
      minPassRateDelta: 0.02,
      maxSafetyRegression: 0,
      maxCostIncreasePercent: 5,
      canaryTrafficPercent: 5,
      requireHumanApproval: true,
      humanApproved: true,
    });
    assert.equal(staged.ok, true);

    const rolledBack = platform.improvementEngine.evaluateLiveCanaryHealth({
      candidateId: diffRes.value.candidateId,
      baselineErrorRate: 0.01,
      canaryErrorRate: 0.05,
      baselineEscalationRate: 0.01,
      canaryEscalationRate: 0.01,
    });
    assert.equal(rolledBack.ok, true);
    assert.equal(rolledBack.value.status, "rolled_back");
    assert.equal(rolledBack.value.canaryTrafficPercent, 0);

    // Time-travel checkpoint fork & redacted trajectory replay diff
    const replay = await platform.replayDebugger.forkAndReplay({
      originalRunId: runRes.runId,
      forkAtStepIndex: 0,
      modelGateway: platform.modelGateway,
      capabilityProfile: "fast-extract",
      modifiedSystemPrompt: "Respond concisely with root cause only.",
    });
    assert.equal(replay.ok, true);
    assert.equal(replay.value.piiRedactedBeforeReplay, true);
    assert.equal(replay.value.outputChanged, true);
  });

  void it("enforces tenant isolation tiers, FinOps 70%/90%/100% quotas + billing export, and CLI commands", async () => {
    const platform = createLocalAgentPlatform();

    assert.equal(
      platform.tenantIsolation.configureTenant({ tenantId: "t-pool", tier: "pooled-logical" }).ok,
      true,
    );
    assert.equal(
      platform.tenantIsolation.configureTenant({
        tenantId: "t-sov",
        tier: "air-gapped-sovereign",
        vpcEndpointId: "vpce-999",
        cmekKeyId: "kms-key-1",
      }).ok,
      true,
    );
    assert.equal(platform.tenantIsolation.resolveStoragePartition("t-sov"), "sovereign://vpce-999");

    platform.finOpsLedger.setBudgetQuota("tenant-fin", "cc-4410", 10);
    assert.equal(
      platform.finOpsLedger.recordUsage({
        tenantId: "tenant-fin",
        costCenter: "cc-4410",
        workspaceId: "ws-1",
        agentId: "cmd",
        runId: "r1",
        resourceType: "inference_tokens",
        quantity: 100_000,
        costUsd: 7.5,
      }).ok,
      true,
    );
    assert.equal(
      platform.finOpsLedger.recordUsage({
        tenantId: "tenant-fin",
        costCenter: "cc-4410",
        workspaceId: "ws-1",
        agentId: "cmd",
        runId: "r2",
        resourceType: "microvm_compute_sec",
        quantity: 600,
        costUsd: 2,
      }).ok,
      true,
    );
    // Exceeding $10 triggers hard quota cutoff
    const overQuota = platform.finOpsLedger.recordUsage({
      tenantId: "tenant-fin",
      costCenter: "cc-4410",
      workspaceId: "ws-1",
      agentId: "cmd",
      runId: "r3",
      resourceType: "webrtc_session_min",
      quantity: 30,
      costUsd: 1,
    });
    assert.equal(overQuota.ok, false);
    assert.deepEqual(
      platform.finOpsLedger.getAlerts().map((alert) => alert.thresholdPercent),
      [70, 90, 100],
    );
    assert.ok(platform.finOpsLedger.exportBillingFeed("csv").includes("microvm_compute_sec"));

    // CLI smoke tests (help, schema, skill inspect, audit boundaries)
    const helpRes = await AgentsCliRunner.run(["help"]);
    assert.equal(helpRes.exitCode, 0);
    const schemaRes = await AgentsCliRunner.run(["schema"]);
    assert.equal(schemaRes.exitCode, 0);
    assert.ok(schemaRes.stdout.includes("AgentSpecManifest"));

    const tempDir = await mkdtemp(join(tmpdir(), "voloux-agents-cli-"));
    try {
      await writeFile(
        join(tempDir, "SKILL.md"),
        "---\nname: cli-skill\ndescription: Inspectable CLI skill.\n---\nRun diagnostics.",
        "utf8",
      );
      const skillRes = await AgentsCliRunner.run(["skill", "inspect", tempDir]);
      assert.equal(skillRes.exitCode, 0);
      assert.ok(skillRes.stdout.includes("cli-skill"));
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
