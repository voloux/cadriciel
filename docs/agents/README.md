[Voloux Documentation Hub](../README.md) / Agents Platform

# Voloux Agents API Usage Guide

`@voloux/agents` is an enterprise, provider-agnostic TypeScript AI agent platform for Node.js with zero external runtime dependencies. It implements the Enterprise Provider-Agnostic AI Agent Platform Specification (`SPEC-AGP-001 v1.0.0`) across eight decoupled planes so teams can author portable `AgentSpec` manifests, typed tools, and modular `SKILL.md` bundles. The runtime automates multi-provider inference failover, durable checkpointing, hybrid RAG with pre-context ACLs, and MCP 2026-07-28 federation. It also enforces isolated microVM sandboxes, OWASP Agentic Top 10 defenses, EU AI Act compliance, and OpenTelemetry GenAI observability.

## Prerequisites

Verify your runtime, compiler, and credential architecture before integrating `@voloux/agents` into a production workload.

- **Node.js runtime:** Use Node.js `>=22.0.0` with native ESM (`"type": "module"`). Every runtime module uses standard `node:*` built-ins with zero third-party runtime packages.
- **TypeScript compiler:** Enable `strict: true`, `exactOptionalPropertyTypes: true`, and `noUncheckedIndexedAccess: true` in `tsconfig.json` to preserve discriminated `Result` and `AgentSpecManifest` type guarantees.
- **Zero static vendor credentials:** Issue short-lived workload leases through `SecretBroker` and `NhiIdentityService` instead of embedding provider API keys or database passwords in manifests or prompts.

## Task and Subpath Navigation Matrix

Route each engineering workflow to the matching guide and `@voloux/agents` subpath exports.

| Engineering Task                                                                                                                       | Documentation Guide                                                             | Primary Subpath Exports                                                                                                        |
| :------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------- |
| Look up exact class signatures, option types, defaults, and all 23 error codes                                                         | [API Reference](./api-reference.md)                                             | All 13 `@voloux/agents/*` subpaths                                                                                             |
| Integrate LLM providers, AG-UI, WebRTC voice, four-tier memory, hybrid RAG, MCP 2026-07-28, skills, and sandboxes                      | [Protocols, Capabilities, and Memory](./protocols-capabilities-and-memory.md)   | `@voloux/agents/model-gateway`, `@voloux/agents/interaction`, `@voloux/agents/knowledge-memory`, `@voloux/agents/capabilities` |
| Configure `AgentSpec` manifests, five-level inheritance, NHI, OPA-style policies, OWASP ASI01–ASI10, EU AI Act, FinOps, HA, and CLI    | [Security, Governance, and Operations](./security-governance-and-operations.md) | `@voloux/agents/control-plane`, `@voloux/agents/security-compliance`, `@voloux/agents/operations`, `@voloux/agents/cli`        |
| Follow six-archetype cookbook recipes, OTel Weaver checks, governed self-improvement, time-travel replay, testing, and troubleshooting | [Patterns, Testing, and Conformance](./patterns-testing-and-conformance.md)     | `@voloux/agents/execution`, `@voloux/agents/observability-eval`, `@voloux/agents/operations`, `@voloux/agents/conformance`     |

_Source: `packages/agents/package.json` `exports` map and `docs/agents/` guide layout._

## Eight-Plane Architectural Topology

Dependencies follow a strict acyclic graph from universal ES2024 contracts to execution and operations. Both `packages/agents/oxlint.config.ts` and `PlaneBoundaryAuditor` reject upward imports, vendor SDK imports, and `node:*` modules inside `src/contracts/`.

```mermaid
flowchart TD
  C["Universal Contracts (@voloux/agents/contracts)"]
  P7["Plane 7: Security, Identity & Compliance"]
  P1["Plane 1: Control & Configuration Plane"]
  P2["Plane 2: Model & Inference Gateway"]
  P3["Plane 3: Interaction & Media Plane"]
  P5["Plane 5: Knowledge & Memory Fabric"]
  P6["Plane 6: Capability & Sandbox Plane"]
  P8["Plane 8: Observability, Eval & Improvement"]
  P4["Plane 4: Execution & Orchestration Plane"]
  OPS["Operations, FinOps, HA, Replay & Emulator"]

  P7 --> C
  P1 --> C
  P2 --> C
  P2 --> P7
  P3 --> C
  P5 --> C
  P5 --> P7
  P6 --> C
  P6 --> P1
  P6 --> P7
  P8 --> C
  P8 --> P5
  P8 --> P7
  P4 --> P2
  P4 --> P3
  P4 --> P5
  P4 --> P6
  P4 --> P7
  P4 --> P8
  OPS --> P4
```

### Open Protocol Boundary Map

Every external integration boundary speaks an open wire protocol rather than a proprietary vendor SDK.

| External Boundary                      | Standard Protocol                | Unit of Exchange                                                      | Platform Entrypoint                             |
| :------------------------------------- | :------------------------------- | :-------------------------------------------------------------------- | :---------------------------------------------- |
| Agent to external tools and data       | MCP (`2026-07-28`)               | Stateless JSON-RPC 2.0 calls, async Tasks, Skills over MCP, MCP Apps  | `McpGateway`, `StreamableHttpMcpTransport`      |
| Independent agent to independent agent | A2A (`v1.0`)                     | Signed `A2aAgentCard`, `HandoffEnvelope`, durable `A2aTaskRecord`     | `A2aProtocolBus`                                |
| Agent backend to web or mobile client  | AG-UI plus A2UI / Open-JSON-UI   | Typed `AgUiEvent` stream, RFC 6902 `STATE_DELTA`, `AgUiUserAction`    | `AgUiStreamController`, `GenerativeUiValidator` |
| Procedural expertise packaging         | Agent Skills (`SKILL.md`)        | YAML frontmatter, Markdown body, `scripts/`, `references/`, `assets/` | `SkillPackageParser`, `AgentSkillsManager`      |
| Telemetry and execution tracing        | OpenTelemetry GenAI (`gen_ai.*`) | Nested `invoke_agent`, `chat`, `execute_tool`, and `embeddings` spans | `OtelGenAiTracer`, `OtelWeaverValidator`        |

_Source: `SPEC-AGP-001` Section 2.2 and `packages/agents/src/` module exports._

## Subpath Export Inventory

Import from the root `@voloux/agents` barrel at application entrypoints. Import targeted subpaths inside libraries to enforce strict plane isolation at compile time and lint time.

| Subpath                              | Primary Exports                                                                                                                                                                           | Runtime Boundary |
| :----------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------- |
| `@voloux/agents`                     | Root barrel re-exporting all eight planes, operations, conformance suites, CLI, and types                                                                                                 | Node.js          |
| `@voloux/agents/contracts`           | `AgentSpecManifest`, `ModelGateway`, `ToolDescriptor`, `PolicyEngine`, `MemoryAndRagFabric`, `HandoffEnvelope`, `ok`, `err`, `createAgentError`, clocks, `AgentSpecYamlParser`            | Universal ES2024 |
| `@voloux/agents/control-plane`       | `AgentSpecValidator`, `LayeredConfigResolver`, `ArtifactRegistry`, `PromotionController`, `SecretBroker`                                                                                  | Node.js          |
| `@voloux/agents/model-gateway`       | `NormalizedModelGateway`, `CapabilityProfileRegistry`, `ProviderHealthTracker`, `OpenAiCompatibleProviderAdapter`, `MockModelProviderAdapter`, `AsyncBatchInferenceQueue`                 | Node.js          |
| `@voloux/agents/interaction`         | `AgUiStreamController`, `GenerativeUiValidator`, `ClientCapabilityNegotiator`, `WebRtcSfuRoomAdapter`, `SemanticTurnDetector`, `VoiceSessionController`                                   | Node.js          |
| `@voloux/agents/execution`           | `AgentExecutionEngine`, `InMemoryCheckpointStore`, `IdempotencyLedger`, `HitlApprovalManager`, `TriggerScheduler`, `A2aProtocolBus`                                                       | Node.js          |
| `@voloux/agents/knowledge-memory`    | `EnterpriseMemoryFabric`, `WorkingMemoryManager`, `ProceduralMemoryRegistry`, `MemoryConsolidationWorker`, `HybridRagEngine`, `InlineCitationVerifier`                                    | Node.js          |
| `@voloux/agents/capabilities`        | `ToolBroker`, four tool adapters, `McpGateway`, `AgentSkillsManager`, `SkillPackageParser`, `SandboxManager`, `EgressInspectingProxy`, `SharedWorkspaceDrive`, `BrowserSandboxSession`    | Node.js          |
| `@voloux/agents/security-compliance` | `NhiIdentityService`, `ContentGuardrailPipeline`, `DeterministicPolicyEngine`, `ComplianceRegistry`, `C2paProvenanceService`, `WormAuditLedger`, `DataResidencyGuard`, `GlobalKillSwitch` | Node.js          |
| `@voloux/agents/observability-eval`  | `OtelGenAiTracer`, `OtelWeaverValidator`, `SemanticDriftClassifier`, `TrajectoryEvaluator`, `GovernedImprovementEngine`                                                                   | Node.js          |
| `@voloux/agents/operations`          | `createLocalAgentPlatform`, `TenantIsolationManager`, `FinOpsLedger`, `HaReplicationCoordinator`, `TrajectoryReplayDebugger`                                                              | Node.js          |
| `@voloux/agents/conformance`         | Nine Section 6 verification suites plus `runAllVerificationSuites`                                                                                                                        | Node.js          |
| `@voloux/agents/cli`                 | `AgentsCliRunner`, `PlaneBoundaryAuditor`                                                                                                                                                 | Node.js CLI      |

_Source: `packages/agents/package.json` `exports` field and `packages/agents/oxlint.config.ts`._

## Five-Minute End-to-End Quick Start

This walkthrough builds a production-style incident remediation agent using `createLocalAgentPlatform`. It validates an `AgentSpec` YAML manifest, ingests an ACL-protected runbook, and pauses on a destructive tool with a microVM snapshot. The flow then resumes via a signed human approval and verifies C2PA provenance, WORM audit integrity, and OpenTelemetry Weaver compliance.

### 1. Author and Validate the `AgentSpec` Manifest

Parse and lint the YAML manifest against production rules. `AgentSpecValidator.parseAndValidate` rejects mutable `:latest` tags, prohibited EU AI Act tiers, and shared-kernel containers in production.

```ts
import { AgentSpecValidator } from "@voloux/agents";

const manifestYaml = `
apiVersion: agentplatform.io/v1
kind: AgentSpec
metadata:
  name: incident-commander
  version: 1.0.0
  owner: reliability-engineering
  costCenter: cc-4410-sre
  compliance:
    euAiActRiskTier: limited
    disclosureRequired: true
    c2paMarkingEnabled: true
    dataResidencyRegions: ["us-central1", "us-east4"]
    zdrProvidersOnly: true
spec:
  archetype: autonomous-execution
  runtime:
    executionPath: durable
    maxSteps: 10
    maxWallClockSeconds: 300
    maxCostUsd: 2.50
    loopDetection:
      maxIdenticalToolCalls: 3
      action: escalate-human
  modelPolicy:
    capabilityProfile: reasoning-frontier
    fallbackProfiles:
      - reasoning-standard
    promptCaching: preferred
  instructions:
    systemPromptRef: prompts/incident-commander@sha256:4a91d2f8e3a1
  rag:
    collections:
      - id: sre-runbooks
        mode: auto-inject
        embeddingProfile: embed-enterprise-v2
        retrieval: hybrid-rrf
        topK: 5
        enforceDocumentAcl: true
        requireCitations: true
  sandbox:
    enabled: true
    computeIsolation: firecracker-microvm
    networkEgress:
      defaultPolicy: deny-all
      allowedDomains: ["status.cloud-provider.example"]
      inspectHttpProxy: true
  governance:
    nhiIdentity: spiffe://corp.local/ns/sre/agent/incident-commander
    policyBundleRef: policies/sre-guardrails@sha256:d810a5123456
    humanApprovalRequiredFor: ["destructive"]
    piiRedactionMode: strict
    auditRetentionDays: 365
`;

const validated = AgentSpecValidator.parseAndValidate(manifestYaml, { environment: "prod" });
if (!validated.ok) {
  throw new Error(`Invalid AgentSpec: ${validated.error.message}`);
}
const manifest = validated.value;
```

### 2. Boot the Platform, Ingest Grounded Knowledge, and Register Tools

Boot an isolated eight-plane emulator with `createLocalAgentPlatform`. Ingest a tenant-scoped runbook into `HybridRagEngine`, register a destructive rollback tool on `ToolBroker`, and subscribe to live `AgUiStreamController` events.

```ts
import { createLocalAgentPlatform } from "@voloux/agents";

const platform = createLocalAgentPlatform();

// 1. Register an ACL-protected RAG collection and ingest a runbook
platform.memoryFabric.rag.createCollection({
  collectionId: "sre-runbooks",
  embeddingProfile: "embed-enterprise-v2",
  embeddingSnapshotId: "embed-v2-2026-06-01",
  mode: "auto-inject",
  enforceDocumentAcl: true,
  requireCitations: true,
});

await platform.memoryFabric.rag.ingestDocument("sre-runbooks", {
  documentId: "runbook-checkout-rollback",
  sourceUri: "git://runbooks/checkout-rollback.md",
  content: "Roll back checkout-api to revision 40 when p99 error rate exceeds 2 percent.",
  mimeType: "text/markdown",
  acl: {
    tenantId: "tenant-prod",
    allowedUsers: ["oncall-alice"],
    allowedGroups: ["sre"],
    allowedRoles: ["operator"],
  },
});

// 2. Register a destructive internal RPC tool with idempotency enabled
platform.internalRpcAdapter.registerHandler("internal://k8s-ops/rollback@v3", async (ctx) => {
  await Promise.resolve();
  return {
    rolledBack: true,
    service: ctx.arguments["service"],
    revision: ctx.arguments["revision"],
  };
});

platform.toolBroker.registerTool(
  {
    id: "internal://k8s-ops/rollback@v3",
    version: "3.0.0",
    source: "custom",
    description: "Roll back a Kubernetes deployment to a target revision.",
    inputSchema: {
      type: "object",
      required: ["service", "revision"],
      properties: { service: { type: "string" }, revision: { type: "number" } },
    },
    sideEffectClass: "destructive",
    idempotencyRequired: true,
    timeoutMs: 15_000,
  },
  "internal-rpc",
);

// 3. Program the local mock model to request the destructive tool on Turn 1
let turn = 0;
platform.primaryProvider.setHandler(() => {
  turn += 1;
  if (turn === 1) {
    return [
      {
        type: "tool_call",
        toolCall: {
          callId: "call_rollback_1",
          toolId: "internal://k8s-ops/rollback@v3",
          arguments: { service: "checkout-api", revision: 41 },
        },
      },
      { type: "finish", finishReason: "tool_calls" },
    ];
  }
  return [
    { type: "text_delta", textDelta: "Rolled back checkout-api to revision 40 cleanly." },
    { type: "finish", finishReason: "stop" },
  ];
});

// 4. Stream AG-UI lifecycle events
platform.agUi.subscribeEvents((event) => {
  console.log(`[AG-UI] ${event.type} (run=${event.runId})`);
});
```

### 3. Execute, Approve the HITL Gate, and Resume Deterministically

Execute the run under a verified `CallerPrincipal`. Because `rollback@v3` carries `sideEffectClass: "destructive"`, `DeterministicPolicyEngine` pauses execution, snapshots the microVM sandbox, and emits `APPROVAL_REQUIRED`. A human operator signs an edited approval (`revision: 40`), and the engine resumes from the committed checkpoint.

```ts
const callerPrincipal = {
  tenantId: "tenant-prod",
  userId: "oncall-alice",
  groups: ["sre"],
  roles: ["operator"],
  scopes: ["read", "write", "destructive"],
};

const paused = await platform.executionEngine.execute({
  manifest,
  callerPrincipal,
  userPrompt: "Roll back checkout-api because p99 errors spiked.",
});

if (paused.status !== "paused_approval" || paused.pendingApproval === undefined) {
  throw new Error(`Expected paused_approval, got ${paused.status}`);
}

// Human operator edits the target revision and signs the decision cryptographically
const signed = platform.hitlManager.signDecision({
  ticketId: paused.pendingApproval.ticketId,
  approverUserId: "sre-lead-bob",
  decision: "edited",
  editedArguments: { service: "checkout-api", revision: 40 },
  reason: "Revision 40 is the last verified healthy release.",
});

const submitted = platform.hitlManager.submitSignedDecision(signed);
if (!submitted.ok) {
  throw new Error(submitted.error.message);
}

// Resume cleanly from the persisted checkpoint and restore the microVM snapshot
const completed = await platform.executionEngine.execute({
  manifest,
  callerPrincipal,
  userPrompt: "Roll back checkout-api because p99 errors spiked.",
  resumeFromRunId: paused.runId,
});

console.log(completed.status, completed.output);
console.log("AI Disclosure:", completed.aiDisclosure);
```

### 4. Verify Provenance, WORM Audit Integrity, and Telemetry Schema

Verify cryptographic C2PA provenance, WORM ledger hash chaining, and OpenTelemetry GenAI semantic conventions in four lines.

```ts
import { OtelWeaverValidator } from "@voloux/agents";

const c2paValid =
  completed.c2paCredential !== undefined &&
  platform.c2paService.verifyCredential(completed.c2paCredential, completed.output);
const auditIntact = platform.auditLedger.verifyIntegrity();
const weaverReport = OtelWeaverValidator.validate(
  platform.tracer.getSpans(),
  platform.tracer.getMetrics(),
);

console.log({ c2paValid, auditIntact, weaverPassed: weaverReport.passed });
```

Replace the mock provider in production by registering `OpenAiCompatibleProviderAdapter` (or a custom `ModelProviderAdapter`) on `NormalizedModelGateway` and swapping the `CapabilityProfileRegistry` mapping with zero agent code edits. See [Protocols, Capabilities, and Memory](./protocols-capabilities-and-memory.md) for production wiring.

## Verification Commands

Run the workspace build, type checks, style gate, test suites, and bundled `voloux-agents` CLI audits from the repository root.

```bash
pnpm --filter @voloux/agents run build
pnpm --filter @voloux/agents run check-types
pnpm exec voloux-quality check packages/agents
pnpm --filter @voloux/agents run test
node packages/agents/bin/voloux-agents.mjs verify
node packages/agents/bin/voloux-agents.mjs audit boundaries packages/agents/src
```

A zero exit code on every command confirms clean strict compilation, zero inter-plane or vendor SDK violations, and passing results across all nine Section 6 verification gates.
