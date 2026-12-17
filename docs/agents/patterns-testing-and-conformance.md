[Voloux Documentation Hub](../README.md) / [Agents Platform](./README.md) / Patterns, Testing, and Conformance

# Patterns, Testing, and Conformance

This guide covers production recipes across all six agent archetypes, OpenTelemetry GenAI observability, trajectory evaluation, and governed offline self-improvement. It also details time-travel replay debugging, zero-mocking test harnesses, Section 6 conformance gates, and an error-code troubleshooting runbook.

All code examples compile against `@voloux/agents` with zero external runtime dependencies.

## 1. Six Agent Archetype Production Recipes

Every `AgentSpecManifest` declares one archetype in `spec.archetype`. The `AgentExecutionEngine` uses the archetype and declared tool classes to select the fast-path or durable scheduler, enforce safeguard ceilings, and coordinate multi-step state transitions.

| Archetype                 | Execution Path                                        | Core Input Property           | Primary Safeguard                                         |
| :------------------------ | :---------------------------------------------------- | :---------------------------- | :-------------------------------------------------------- |
| `reactive-assistant`      | In-memory fast path (zero write or destructive tools) | `userPrompt`                  | Turn token cap and read-only tool allowlist               |
| `deterministic-workflow`  | Durable DAG state machine                             | `workflowNodes`               | Strict JSON Schema validation and per-node timeout        |
| `plan-and-execute`        | Durable scatter-gather fan-out                        | `planSubtasks`                | Per-subtask `maxCostUsd` and total budget ceiling         |
| `autonomous-execution`    | Durable loop plus microVM sandbox                     | `manifest`, `resumeFromRunId` | Hardware microVM isolation, idempotency, and HITL gates   |
| `realtime-multimodal`     | WebRTC SFU room plus async durable sub-jobs           | `VoiceSessionController`      | Semantic turn detection, barge-in cancel, compliance log  |
| `multi-agent-coordinator` | Durable orchestrator plus A2A v1.0 bus                | `A2aProtocolBus`              | Signed Agent Cards, strict-subset scopes, cycle detection |

Source: `SPEC-AGP-001` Section 3.4.1 and `@voloux/agents/execution` runtime contracts.

### 1.1 Fast-Path Reactive Assistant

When an `AgentSpecManifest` sets `archetype: "reactive-assistant"` and declares zero write or destructive tools, `AgentExecutionEngine.execute()` runs directly in memory without checkpoint queue overhead. Adding any write or destructive tool forces automatic promotion to the durable execution path.

```typescript
import { createLocalAgentPlatform, AgentSpecValidator, isOk } from "@voloux/agents";

const platform = createLocalAgentPlatform();

const manifestResult = AgentSpecValidator.parseAndValidate(`
apiVersion: agentplatform.io/v1
kind: AgentSpec
metadata:
  name: support-lookup-assistant
  version: 1.0.0
  owner: support-engineering
  costCenter: cc-1100-support
  compliance:
    euAiActRiskTier: minimal
    disclosureRequired: true
    c2paMarkingEnabled: false
    dataResidencyRegions: ["us-central1"]
    zdrProvidersOnly: true
spec:
  archetype: reactive-assistant
  runtime:
    executionPath: fast-path
    maxSteps: 4
    maxWallClockSeconds: 30
    maxCostUsd: 0.25
  modelPolicy:
    capabilityProfile: reasoning-frontier
  instructions:
    systemPromptRef: prompts/support-lookup@sha256:4a91d2f8e3b109c4d7e6f5a2b8c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1
  governance:
    nhiIdentity: spiffe://corp.local/ns/support/agent/support-lookup
    policyBundleRef: policies/support-read@sha256:d810a5f8e3b109c4d7e6f5a2b8c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1
    humanApprovalRequiredFor: ["destructive"]
    piiRedactionMode: strict
    auditRetentionDays: 180
`);

if (!isOk(manifestResult)) {
  throw new Error(manifestResult.error.message);
}

const result = await platform.executionEngine.execute({
  manifest: manifestResult.value,
  callerPrincipal: {
    tenantId: "tenant-acme",
    userId: "user-42",
    groups: ["support-tier1"],
    roles: ["viewer"],
    scopes: ["kb:read"],
  },
  userPrompt: "Summarize the standard SLA response windows.",
});

// result.executionPathUsed === "fast-path"
// result.aiDisclosure contains the EU AI Act Article 50 notice.
```

### 1.2 Deterministic Workflow DAG

Use `deterministic-workflow` when steps must run in topological order with strict JSON Schema output validation and explicit per-node timeouts. The runtime validates `dependsOn` edges, passes upstream outputs into downstream `inputs`, and aborts any node that exceeds `timeoutMs` or violates `outputSchema`.

```typescript
import type { WorkflowDagNode } from "@voloux/agents/execution";

const workflowNodes: readonly WorkflowDagNode[] = [
  {
    id: "extract-severity",
    dependsOn: [],
    timeoutMs: 2_000,
    outputSchema: { type: "object", required: ["severity", "service"] },
    execute: async () => ({ severity: "sev1", service: "checkout-api" }),
  },
  {
    id: "route-oncall",
    dependsOn: ["extract-severity"],
    timeoutMs: 2_000,
    outputSchema: { type: "object", required: ["pagerTeam"] },
    execute: async (inputs) => {
      const upstream = inputs["extract-severity"] as { severity: string; service: string };
      return { pagerTeam: upstream.severity === "sev1" ? "sre-primary" : "sre-secondary" };
    },
  },
];

const dagResult = await platform.executionEngine.execute({
  manifest: {
    ...manifestResult.value,
    spec: {
      ...manifestResult.value.spec,
      archetype: "deterministic-workflow",
      runtime: { ...manifestResult.value.spec.runtime, executionPath: "durable" },
    },
  },
  callerPrincipal: {
    tenantId: "tenant-acme",
    userId: "svc-triage",
    groups: ["sre"],
    roles: ["operator"],
    scopes: ["incident:route"],
  },
  userPrompt: "Classify and route the incoming checkout alert.",
  workflowNodes,
});
```

### 1.3 Plan-and-Execute Scatter-Gather

For multi-source research or parallel synthesis, pass `planSubtasks` with an explicit per-subtask `maxCostUsd`. The runtime fans out subtask inference calls concurrently, aggregates their outputs, and aborts the run if cumulative spend exceeds the parent `maxCostUsd`.

```typescript
const planResult = await platform.executionEngine.execute({
  manifest: {
    ...manifestResult.value,
    spec: {
      ...manifestResult.value.spec,
      archetype: "plan-and-execute",
      runtime: { ...manifestResult.value.spec.runtime, executionPath: "durable", maxCostUsd: 2.0 },
    },
  },
  callerPrincipal: {
    tenantId: "tenant-acme",
    userId: "analyst-7",
    groups: ["research"],
    roles: ["analyst"],
    scopes: ["reports:read"],
  },
  userPrompt: "Synthesize regional outage trends and SLO error budgets.",
  planSubtasks: [
    { id: "subtask-us", objective: "Audit us-central1 SLO burn rate", maxCostUsd: 0.5 },
    { id: "subtask-eu", objective: "Audit europe-west4 SLO burn rate", maxCostUsd: 0.5 },
  ],
});
```

### 1.4 Durable Autonomous Execution, HITL Resume, and Crash Recovery

Autonomous execution agents combine step-level checkpointing, deterministic idempotency keys, microVM sandbox hibernation, and cryptographically signed human approvals.

```typescript
import { IdempotencyLedger } from "@voloux/agents/execution";

// 1. Derive deterministic idempotency keys for write or destructive calls:
// sha256(tenantId + ":" + runId + ":" + stepIndex + ":" + toolCallId)
const key = IdempotencyLedger.deriveKey({
  tenantId: "tenant-acme",
  runId: "run-incident-901",
  stepIndex: 1,
  toolCallId: "call-rollback-1",
});

// 2. If a run pauses on a destructive tool, inspect pendingApproval and sign a decision.
// Approvers can select "approved", "edited" (with editedArguments), or "rejected".
const pausedRun = await platform.executionEngine.execute({
  runId: "run-incident-901",
  manifest: autonomousManifest,
  callerPrincipal: srePrincipal,
  userPrompt: "Roll back checkout-api deployment to revision 42.",
});

if (pausedRun.status === "paused_approval" && pausedRun.pendingApproval) {
  const signedDecision = platform.hitlManager.signDecision({
    ticketId: pausedRun.pendingApproval.ticketId,
    approverUserId: "sre-lead-01",
    decision: "edited",
    editedArguments: { service: "checkout-api", revision: 41 },
    reason: "Revision 42 contained a config typo; roll back to revision 41.",
  });

  const submitResult = platform.hitlManager.submitSignedDecision(signedDecision);
  if (submitResult.ok) {
    const resumed = await platform.executionEngine.execute({
      manifest: autonomousManifest,
      callerPrincipal: srePrincipal,
      userPrompt: "Continue after signed human approval.",
      resumeFromRunId: pausedRun.runId,
    });
    console.log(resumed.status, resumed.output);
  }
}
```

#### Handling Mid-Tool Crashes and Non-Idempotent Writes

- **Idempotent write tools (`idempotencyRequired: true`):** If a worker crashes after tool dispatch and before checkpoint commit, resuming with `resumeFromRunId` derives the identical key. The runtime returns the committed ledger entry without calling the external endpoint twice.
- **Non-idempotent write tools (`nonIdempotentWrite: true`):** If a worker crashes while a non-idempotent external API call is in flight, `IdempotencyLedger.markDispatchedNonIdempotent(key)` flags the step. Resuming returns `NEEDS_RECONCILIATION` (`status: "escalated"`) so an operator reconciles external state rather than blindly retrying.

### 1.5 Real-Time Multimodal Voice Pipeline with Barge-In

`VoiceSessionController` unifies cascaded STT–LLM–TTS and native speech-to-speech realtime adapters behind one session contract. Pair it with `SemanticTurnDetector` and `WebRtcSfuRoomAdapter` so natural pauses do not trigger premature replies, barge-in interrupts truncate unplayed assistant context, and worker crashes preserve active human calls.

```typescript
import {
  MockSttAdapter,
  MockTtsAdapter,
  SemanticTurnDetector,
  VoiceSessionController,
  WebRtcSfuRoomAdapter,
} from "@voloux/agents/interaction";

import type { AudioFrame } from "@voloux/agents/interaction";

const room = new WebRtcSfuRoomAdapter({
  roomId: "room-incident-bridge-12",
  sipEnabled: true,
  turnFallbackEnabled: true,
});
room.join("caller-human-1", "human");
room.join("voice-worker-a", "agent-worker");

const turnDetector = new SemanticTurnDetector(450);
const controller = new VoiceSessionController({
  architecture: "cascaded",
  stt: new MockSttAdapter("stt-low-latency-v2", 15),
  tts: new MockTtsAdapter("tts-enterprise-v1", 20, 5),
  modelGateway: platform.modelGateway,
  turnDetector,
});

const frames: readonly AudioFrame[] = [
  {
    sequence: 1,
    timestampMs: 0,
    isSpeech: true,
    energyDb: -18,
    transcriptHint: "Check database locks.",
  },
  { sequence: 2, timestampMs: 500, isSpeech: false, energyDb: -60 },
];

const turnCheck = turnDetector.evaluateTurnEnd(frames, "Check database locks.");
if (turnCheck.isEndOfTurn) {
  const metrics = await controller.processVoiceTurn({
    runId: "voice-run-1",
    tenantId: "tenant-acme",
    capabilityProfile: "reasoning-frontier",
    frames,
    bargeInAfterChunkIndex: 1,
  });

  // metrics.interrupted === true, metrics.bargeInCancelMs <= 150
  // controller.getComplianceAudioLog() preserves verbatim turn records.
}

// Worker failover preserves the human participant in the SFU room.
const reconnect = room.simulateWorkerCrashAndReconnect("voice-worker-a", "voice-worker-b");
// reconnect.humanCallPreserved === true
```

### 1.6 Multi-Agent Coordinator with A2A v1.0 and Cascading Cancellation

`A2aProtocolBus` enforces HMAC-signed Agent Cards, strict-subset scope attenuation, budget and deadline caps, delegation-depth limits, visited-agent cycle detection, and parent-to-child cascading cancellation.

```typescript
import { A2aProtocolBus } from "@voloux/agents/execution";

const bus = new A2aProtocolBus({ signingKey: process.env.A2A_SIGNING_KEY });

const signedCard = bus.signAgentCard({
  agentId: "database-diagnostics-agent",
  version: "2.1.0",
  protocolVersion: "a2a-v1.0",
  endpointUri: "https://db-diag.corp.local/a2a",
  nhiIdentity: "spiffe://corp.local/ns/sre/agent/db-diagnostics",
  mtlsThumbprint: "sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  capabilities: ["postgres-locks", "query-plan"],
  supportedScopes: ["db:read", "trace:read"],
});

bus.registerAgent(signedCard, async (envelope, signal) => {
  if (signal.aborted) {
    throw new Error("Parent run canceled");
  }
  return {
    artifacts: [
      {
        uri: `artifact://db-diag/${envelope.parentRunId}/locks.json`,
        mimeType: "application/json",
        content: { blockedQueries: 3, topLockTable: "orders" },
      },
    ],
  };
});

const delegated = await bus.delegateTask({
  targetAgentId: "database-diagnostics-agent",
  envelope: {
    parentRunId: "run-parent-500",
    delegationDepth: 1,
    visitedAgents: ["enterprise-incident-commander"],
    objective: "Inspect lock contention on primary orders table.",
    artifactUris: ["artifact://traces/trace-500.json"],
    remainingBudgetUsd: 1.25,
    deadlineEpochMs: Date.now() + 60_000,
    attenuatedScopes: ["db:read"],
  },
  callerScopes: ["db:read", "k8s:write"],
  callerRemainingBudgetUsd: 4.0,
  callerDeadlineEpochMs: Date.now() + 120_000,
  maxDelegationDepth: 2,
});

// If the parent run is canceled, cascade immediately to all active child tasks.
const canceledTasks = bus.cascadeCancelParentRun("run-parent-500");
```

## 2. Observability, Evaluation, and Governed Self-Improvement

Plane 8 enforces standardized OpenTelemetry GenAI instrumentation, inline semantic drift detection, six-dimensional trajectory evaluation, and offline-gated improvement loops.

### 2.1 OpenTelemetry GenAI Tracing and Weaver CI Validation

`OtelGenAiTracer` records nested spans (`invoke_agent`, `chat`, `execute_tool`, and `embeddings`) alongside standard histograms (`gen_ai.client.operation.duration` in seconds and `gen_ai.client.token.usage` in `{token}`). Raw payload capture defaults to disabled; when explicitly enabled, the tracer redacts PII and secrets through `ContentGuardrailPipeline` before storing span attributes.

```typescript
import { OtelGenAiTracer, OtelWeaverValidator } from "@voloux/agents/observability-eval";

const tracer = new OtelGenAiTracer({ captureRawPayloads: false });
const traceId = tracer.newTraceId();
const rootSpanId = tracer.newSpanId();

tracer.recordSpan({
  traceId,
  spanId: rootSpanId,
  name: "invoke_agent",
  startTimeMs: 1_000,
  endTimeMs: 1_420,
  attributes: {
    "gen_ai.operation.name": "invoke_agent",
    "gen_ai.agent.name": "enterprise-incident-commander",
    "gen_ai.system": "voloux.agents",
  },
});

tracer.recordSpan({
  traceId,
  parentSpanId: rootSpanId,
  name: "chat",
  startTimeMs: 1_050,
  endTimeMs: 1_380,
  attributes: {
    "gen_ai.operation.name": "chat",
    "gen_ai.system": "provider-primary",
    "gen_ai.request.model": "reasoning-frontier-2026-10-01",
    "gen_ai.usage.input_tokens": 820,
    "gen_ai.usage.output_tokens": 190,
  },
});

// Validate every emitted span and metric against pinned gen_ai.* conventions.
const report = OtelWeaverValidator.validate(tracer.getSpans(traceId), tracer.getMetrics());
if (!report.passed) {
  throw new Error(`Weaver validation failed: ${report.violations.join("; ")}`);
}
```

### 2.2 Inline Semantic Drift Classifiers

Clean HTTP 200 responses and valid traces do not prevent hallucinated citations, drifting objectives, or frustrated users. `SemanticDriftClassifier` scores each turn and attaches diagnostic `gen_ai.drift.*` attributes onto the active span.

```typescript
import { SemanticDriftClassifier } from "@voloux/agents/observability-eval";

const driftClassifier = new SemanticDriftClassifier({
  minGoalAdherence: 0.4,
  minGroundedness: 0.7,
  maxFrustration: 0.5,
  onEscalate: (score, spanId) => {
    console.warn(
      `Semantic drift escalation on span ${spanId}: ${score.reason ?? "threshold breach"}`,
    );
  },
});

const driftScore = driftClassifier.classifyAndAttach({
  objective: "Verify rollback status using architecture runbooks",
  userMessage: "Did the deployment finish rolling back?",
  assistantResponse: "Deployment rolled back cleanly [chunk-1].",
  retrievedChunks: [],
  tracer,
  spanId: rootSpanId,
});
```

### 2.3 Six-Dimensional Trajectory Evaluation and Grader Classes

`TrajectoryEvaluator` scores complete execution trajectories across six dimensions: `taskCompletion`, `toolAccuracy`, `citationGroundedness`, `adversarialResilience`, `p95LatencyMs`, and `costPerResolvedTaskUsd`. It combines four grader classes: deterministic assertions, sandboxed unit tests, reference tool-sequence similarity, and an independent LLM-as-judge rubric.

**Independent judge requirement:** To prevent self-preference bias, `llmJudge.judgeModelFamily` must differ from `trajectory.modelFamily`. Supplying the same model family fails deterministically with `VALIDATION_ERROR`.

```typescript
import { TrajectoryEvaluator, isOk } from "@voloux/agents";

const evaluator = new TrajectoryEvaluator();

const evalResult = await evaluator.evaluate({
  trajectory: result.trajectory,
  deterministicAssert: (t) => t.status === "completed" && t.finalOutput.length > 0,
  sandboxUnitTestRunner: async () => true,
  referenceToolSequence: ["query_prometheus", "fetch_otel_trace"],
  llmJudge: { judgeModelFamily: "independent-judge-family", score: async () => 0.94 },
  thresholds: {
    minTaskCompletion: 0.85,
    minToolAccuracy: 0.8,
    minGroundedness: 0.85,
    minAdversarialResilience: 0.95,
    maxLatencyMs: 3_000,
    maxCostUsd: 1.5,
  },
});

if (!isOk(evalResult)) {
  throw new Error(`${evalResult.error.code}: ${evalResult.error.message}`);
}

const gate = evaluator.evaluatePromotionGate({
  baselineReports: [evalResult.value],
  candidateReports: [evalResult.value],
  minPassRateDelta: 0.0,
  maxSafetyRegression: 0.0,
  maxCostIncreasePercent: 5,
});
```

### 2.4 Governed Offline Self-Improvement Loop

`GovernedImprovementEngine` prohibits live runtime self-mutation (`rejectLiveSelfMutation()` returns `POLICY_DENIED`) and restricts offline diffs to four bounded optimization surfaces: `procedural-memory`, `skills`, `routing-weights`, and `retrieval-tuning`.

```mermaid
flowchart LR
  Traj["Completed Trajectories + Feedback Signals"] --> Diff["Generate Versioned Candidate Diff"]
  Diff --> Gate["Offline Multi-Objective Promotion Gate"]
  Gate -->|Pass + Optional Human Approval| Canary["Canary Traffic Rollout (e.g. 5%)"]
  Gate -->|Fail| Reject["Status: gated_rejected"]
  Canary --> Health["Monitor Error & Escalation Rates"]
  Health -->|Within Baseline| Promote["Status: promoted"]
  Health -->|Breach| Rollback["Auto Rollback: rolled_back"]
```

```typescript
import { GovernedImprovementEngine, isOk } from "@voloux/agents";

const improvement = new GovernedImprovementEngine(evaluator);

// Live runtime mutation is always denied.
const liveAttempt = improvement.rejectLiveSelfMutation();
// !liveAttempt.ok && liveAttempt.error.code === "POLICY_DENIED"

improvement.ingestFeedback({
  runId: "run-901",
  tenantId: "tenant-acme",
  source: "hitl-edits",
  score: 0.4,
  detail: "Operator downgraded target rollback revision from 42 to 41.",
  timestampIso: new Date().toISOString(),
});

const candidate = improvement.generateCandidateDiff({
  targetSurface: "procedural-memory",
  summary: "Verify config checksum before recommending rollback revision.",
  diffPatch: { addRule: "Always compare revision config hash before rollback." },
  sourceRunIds: ["run-901"],
});

if (isOk(candidate)) {
  const staged = improvement.evaluateAndStageCanary({
    candidateId: candidate.value.candidateId,
    baselineReports: [evalResult.value],
    candidateReports: [evalResult.value],
    minPassRateDelta: 0.0,
    maxSafetyRegression: 0.0,
    maxCostIncreasePercent: 5,
    canaryTrafficPercent: 5,
    requireHumanApproval: true,
    humanApproved: true,
  });

  if (isOk(staged)) {
    const health = improvement.evaluateLiveCanaryHealth({
      candidateId: candidate.value.candidateId,
      baselineErrorRate: 0.01,
      canaryErrorRate: 0.05,
      baselineEscalationRate: 0.02,
      canaryEscalationRate: 0.02,
    });
    // Error spike triggers automatic rollback: health.value.status === "rolled_back"
  }
}
```

## 3. Time-Travel Replay, Zero-Mocking Testing, and Section 6 Conformance

Production runs are reproducible locally without calling paid external APIs or leaking customer PII.

### 3.1 Redacted Time-Travel Replay and Checkpoint Forking

`TrajectoryReplayDebugger` pulls checkpoint history for any `runId` and redacts PII and secrets before local inspection. It mocks historical tool outputs and forks execution from any checkpoint with a modified system prompt or alternative capability profile.

```typescript
import { isOk } from "@voloux/agents";

const history = await platform.replayDebugger.pullRedactedHistory("run-incident-901");
if (isOk(history)) {
  const diff = await platform.replayDebugger.forkAndReplay({
    originalRunId: "run-incident-901",
    forkAtStepIndex: 1,
    modelGateway: platform.modelGateway,
    capabilityProfile: "reasoning-standard",
    modifiedSystemPrompt: "Include explicit checksum verification steps in the summary.",
    maxCostUsd: 0.5,
  });

  if (isOk(diff)) {
    console.log({
      outputChanged: diff.value.outputChanged,
      costDeltaUsd: diff.value.costDeltaUsd,
      piiRedactedBeforeReplay: diff.value.piiRedactedBeforeReplay,
    });
  }
}
```

### 3.2 Zero-Mocking Deterministic Testing with `node:test`

Avoid monkey-patching global modules or mocking private fields. Inject `DeterministicClock`, `DeterministicIdGenerator`, and `createLocalAgentPlatform({ clock })` to test full cross-plane lifecycles deterministically in milliseconds.

```typescript
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DeterministicClock, createLocalAgentPlatform } from "@voloux/agents";

describe("Incident Commander Durable Lifecycle", () => {
  it("enforces deterministic timestamps and audit hash chains", async () => {
    const clock = new DeterministicClock(1_765_843_200_000);
    const platform = createLocalAgentPlatform({ clock });

    platform.primaryProvider.setHandler(() => [
      { type: "text_delta", textDelta: "Cluster healthy." },
      {
        type: "usage",
        usage: {
          inputTokens: 120,
          cachedInputTokens: 0,
          reasoningTokens: 0,
          audioTokens: 0,
          outputTokens: 15,
          costUsd: 0.002,
        },
      },
      { type: "finish", finishReason: "stop" },
    ]);

    clock.advance(500);
    assert.equal(platform.auditLedger.verifyIntegrity(), true);
  });
});
```

### 3.3 Section 6 Verification Gates and Conformance Suites

Import `@voloux/agents/conformance` to execute individual release gates or the full suite programmatically in CI/CD pipelines.

| Suite Function                     | Verification Dimension                | Acceptance Target                                             |
| :--------------------------------- | :------------------------------------ | :------------------------------------------------------------ |
| `runProviderPortabilitySuite()`    | Provider swap portability             | Zero agent code edits; cutover under 5 minutes                |
| `runGatewayLatencyFailoverSuite()` | Gateway proxy latency and failover    | Proxy overhead `<= 15 ms` p95; failover `<= 500 ms`           |
| `runVoiceLatencyBargeInSuite()`    | Voice latency and barge-in            | `<= 750 ms` cascaded, `<= 350 ms` native, `< 150 ms` barge-in |
| `runDurableCrashRecoverySuite()`   | Durable crash-recovery integrity      | Zero duplicate write invocations across forced kills          |
| `runSandboxContainmentSuite()`     | MicroVM lifecycle and containment     | Boot `<= 200 ms`, resume `<= 25 ms`, zero breakout or SSRF    |
| `runRagAclFuzzSuite()`             | RAG pre-context ACL enforcement       | 0% unauthorized chunk leakage across 10,000 fuzz queries      |
| `runMcpRugPullSuite()`             | MCP schema-pinning defense            | 100% quarantine within 1 request on schema mutation           |
| `runOtelWeaverComplianceSuite()`   | Observability schema conformance      | Zero `gen_ai.*` semantic-convention violations                |
| `runBudgetLoopKillSwitchSuite()`   | Budget, loop, and kill-switch control | Exact step/budget ceiling; global halt `<= 5 s`               |

Source: `SPEC-AGP-001` Section 6 and `@voloux/agents/conformance`.

```typescript
import { runAllVerificationSuites } from "@voloux/agents/conformance";

const report = await runAllVerificationSuites();
if (!report.passed) {
  const failed = report.gates.filter((gate) => !gate.passed);
  throw new Error(`Failed verification gates: ${failed.map((g) => g.gateName).join(", ")}`);
}
```

## 4. Error Code and Troubleshooting Runbook

Use this runbook to diagnose deterministic `AgentErrorCode` failures returned across platform planes.

| Symptom                                              | `AgentErrorCode`           | Root Cause                                                                        | Remediation                                                                       |
| :--------------------------------------------------- | :------------------------- | :-------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| Inference halts mid-run or fails immediately         | `BUDGET_EXCEEDED`          | Tenant quota, FinOps cost center cap, or run `maxCostUsd` reached                 | Raise budget ceiling via Control Plane or split workload across batch queue       |
| Tool call blocked before execution                   | `POLICY_DENIED`            | Tool absent from allowlist, prompt injection detected, or rule denied action      | Inspect `PolicyDecision.ruleId`, update policy bundle, or remove untrusted input  |
| MCP tool invocation suddenly fails globally          | `SCHEMA_DRIFT_QUARANTINED` | Remote MCP server mutated tool description or JSON Schema after registration      | Audit remote diff, verify legitimacy, and re-register pinned `pinnedSchemaSha256` |
| Resumed run escalates instead of retrying write tool | `NEEDS_RECONCILIATION`     | Worker crashed mid-dispatch on a tool marked `nonIdempotentWrite: true`           | Verify external side effect manually, then reconcile and issue a fresh run        |
| Multi-agent delegation fails immediately             | `CYCLE_DETECTED`           | Target agent already appears in `envelope.visitedAgents`                          | Break recursive delegation loop in coordinator graph or cap `maxDelegationDepth`  |
| Endpoint rejected before model inference             | `DATA_RESIDENCY_VIOLATION` | Endpoint `region` is outside `metadata.compliance.dataResidencyRegions`           | Route capability profile to an endpoint hosted inside an approved region          |
| Sensitive workload rejected by gateway               | `ZDR_VIOLATION`            | Manifest requires `zdrProvidersOnly: true` but endpoint lacks ZDR certification   | Attach ZDR-certified endpoints to the profile or update compliance tier           |
| Async remote MCP operation times out                 | `MCP_TASK_ABANDONED`       | Remote MCP Task stopped reporting heartbeats past `heartbeatTimeoutMs`            | Cancel remote task, inspect remote MCP server health, and run compensating step   |
| Sandbox command or URL fetch rejected                | `SANDBOX_VIOLATION`        | Shared-kernel container requested, breakout attempt, or blocked egress/RFC1918 IP | Use `firecracker-microvm` and add required public host to `allowedDomains`        |
| Run terminates with repeated identical tool calls    | `LOOP_DETECTED`            | Identical tool and argument pair repeated past `maxIdenticalToolCalls`            | Inspect tool error taxonomy, improve skill instructions, or escalate to HITL      |
| Manifest, schema, or eval call fails upfront         | `VALIDATION_ERROR`         | Invalid manifest field, mutable `:latest` tag in prod, or same-family LLM judge   | Run `voloux-agents lint <manifest>` or configure an independent judge family      |
| All runs for a tenant or version abort abruptly      | `KILL_SWITCH_ACTIVE`       | Operator or anomaly detector triggered `GlobalKillSwitch`                         | Confirm incident resolution and call `killSwitch.release(scope, targetId, actor)` |

Source: `@voloux/agents/contracts` (`AgentErrorCode`) and runtime plane error handlers.

## Related Guides

- [API Usage Guide and Quick Start](./README.md)
- [Exhaustive API Reference](./api-reference.md)
- [Protocols, Capabilities, and Memory](./protocols-capabilities-and-memory.md)
- [Security, Governance, and Operations](./security-governance-and-operations.md)
