[Voloux Documentation Hub](../README.md) / [Agents Platform](./README.md) / Protocols, Capabilities, and Memory

# Model Gateway, Open Protocols, Memory Fabric, and Sandboxes

This guide details how to integrate commercial and self-hosted LLM providers and stream AG-UI and WebRTC voice sessions. It also covers four-tier bitemporal memory, ACL-enforced hybrid RAG, MCP 2026-07-28 federation, modular `SKILL.md` bundles, and isolated microVM sandboxes.

## 1. Model Gateway and Provider Integration (`@voloux/agents/model-gateway`)

`NormalizedModelGateway` isolates upstream runtimes from vendor SDK churn, silent model drift, and regional outages. Agent manifests reference logical capability profiles (`reasoning-frontier`, `coding-high`, `fast-extract`) rather than hardcoded vendor model IDs.

### Snapshot Pinning, Health Scoring, and Cross-Provider Failover

`CapabilityProfileRegistry.registerProfile` rejects rolling vendor aliases (`-latest`, `-stable`, `-preview`, and `-edge`). Every registered profile MUST pin an explicit dated (`-2026-06-15`) or semver (`v2.1.0`) snapshot. During inference, `NormalizedModelGateway` filters candidates by `DataResidencyGuard` (`dataResidencyRegions` and `zdrProvidersOnly`), prioritizes sticky prompt-cache endpoints, and ranks healthy endpoints via `ProviderHealthTracker`.

```mermaid
sequenceDiagram
  participant Engine as AgentExecutionEngine
  participant GW as NormalizedModelGateway
  participant P1 as Primary Provider (Family A)
  participant P2 as Fallback Provider (Family B)

  Engine->>GW: invoke(capabilityProfile="reasoning-frontier", thinkingSignature="sig_a", providerExtensions={a_only:true})
  GW->>P1: invokeStream(endpoint="a-us")
  P1-->>GW: HTTP 429 or Mid-Stream HTTP 503
  GW->>GW: Trip circuit breaker; strip Family A thinkingSignature and unsupported extensions
  GW-->>Engine: onFailover(strippedThinkingSignatures=true, strippedExtensions=["a_only"])
  GW->>P2: invokeStream(endpoint="b-us", sanitizedRequest)
  P2-->>GW: text_delta + usage + finish
  GW-->>Engine: Normalized InferenceChunk stream + exact USD cost
```

### Wiring Self-Hosted or Commercial OpenAI-Compatible Endpoints

Connect vLLM, SGLang, or commercial OpenAI-compatible inference endpoints through `OpenAiCompatibleProviderAdapter` while keeping credentials ephemeral via `SecretBroker`.

```ts
import {
  AsyncBatchInferenceQueue,
  NormalizedModelGateway,
  OpenAiCompatibleProviderAdapter,
  SecretBroker,
} from "@voloux/agents";

const secretBroker = new SecretBroker();
secretBroker.storeSecret("vllm-gateway-token", "ephemeral-workload-token");

const gateway = new NormalizedModelGateway({
  onFailover: (event) => {
    console.warn(
      `Failover ${event.fromEndpointId} -> ${event.toEndpointId} (${event.elapsedMs}ms)`,
    );
  },
});

const vllmAdapter = new OpenAiCompatibleProviderAdapter({
  providerId: "vllm-internal",
  modelFamily: "open-weight",
  baseUrl: "https://vllm.corp.internal",
  getAuthHeader: async () => {
    const lease = secretBroker.acquireWorkloadLease({
      secretName: "vllm-gateway-token",
      actorNhi: "spiffe://corp.local/ns/ai/agent/gateway",
      scopes: ["inference"],
    });
    if (!lease.ok) {
      throw new Error(lease.error.message);
    }
    return `Bearer ${lease.value.value}`;
  },
});

gateway.registerAdapter(vllmAdapter);
gateway.setTenantBudgetLimit("tenant-prod", 250);

const registered = gateway.profiles.registerProfile("reasoning-frontier", [
  {
    endpointId: "vllm-us-central1",
    providerId: "vllm-internal",
    modelFamily: "open-weight",
    snapshotId: "llama-4-70b-2026-06-15",
    region: "us-central1",
    zdrCertified: true,
    supportsReasoning: true,
    supportsPromptCaching: true,
    supportsBatch: true,
    supportedExtensions: [],
    pricing: {
      inputPerMillionUsd: 0.8,
      cachedInputPerMillionUsd: 0.2,
      reasoningPerMillionUsd: 1.2,
      audioPerMillionUsd: 0,
      outputPerMillionUsd: 1.6,
    },
  },
]);
if (!registered.ok) {
  throw new Error(registered.error.message);
}

// Route offline evaluations to the discounted asynchronous batch lane (50% default discount)
const batchQueue = new AsyncBatchInferenceQueue({ gateway, discountFactor: 0.5 });
const batchJob = batchQueue.enqueue({
  tenantId: "tenant-prod",
  profile: "reasoning-frontier",
  requests: [],
});
```

## 2. AG-UI Streams, Safe Generative UI, and Real-Time Voice (`@voloux/agents/interaction`)

Plane 3 transports typed UI events, validates declarative component trees, degrades unsupported client modalities to Markdown, and manages sub-second WebRTC voice turns.

### Bidirectional AG-UI and Declarative Generative UI

Use `AgUiStreamController` to emit lifecycle events (`RUN_STARTED`, `AI_DISCLOSURE`, `STATE_DELTA`, `TEXT_MESSAGE_CONTENT`, `TOOL_CALL_START`, `TOOL_CALL_END`, `GENERATIVE_UI_SPEC`, `APPROVAL_REQUIRED`, `RUN_FINISHED`, `RUN_ERROR`) and consume client `AgUiUserAction` interrupts. Validate every rich UI payload through `ClientCapabilityNegotiator.negotiateUiPayload` so raw HTML or inline JavaScript never reaches a frontend renderer.

```ts
import { AgUiStreamController, ClientCapabilityNegotiator } from "@voloux/agents";

const agUi = new AgUiStreamController();
agUi.emitStateDelta("run-101", [{ op: "add", path: "/incident/status", value: "mitigating" }]);

const uiNegotiation = ClientCapabilityNegotiator.negotiateUiPayload(
  {
    format: "a2ui",
    version: "1.0",
    root: {
      component: "Card",
      props: { title: "Checkout Latency", summary: "p99 dropped to 110 ms after rollback." },
    },
  },
  {
    supportsAudio: false,
    supportsVideo: false,
    supportedUiSpecs: ["a2ui"],
    supportsMarkdown: true,
  },
);

agUi.emit({
  type: "GENERATIVE_UI_SPEC",
  runId: "run-101",
  format: uiNegotiation.mode === "declarative" ? uiNegotiation.format : "markdown-fallback",
  spec: uiNegotiation.mode === "declarative" ? uiNegotiation.spec : uiNegotiation.markdown,
  timestampMs: Date.now(),
});
```

### Cascaded Versus Native Speech-to-Speech Voice Pipelines

Choose the voice architecture based on latency, auditability, and tool-execution complexity.

| Dimension               | Cascaded Pipeline (`architecture: "cascaded"`)                                     | Native Speech-to-Speech (`architecture: "native-speech-to-speech"`) |
| :---------------------- | :--------------------------------------------------------------------------------- | :------------------------------------------------------------------ |
| Stages                  | Swappable `SttAdapter` -> `ModelGateway` -> `TtsAdapter`                           | Single `RealtimeSpeechAdapter` audio-in/audio-out stream            |
| Target TTFA (Section 6) | `<= 750 ms` p95                                                                    | `<= 350 ms` p95                                                     |
| Barge-in cancellation   | `<= 150 ms`; truncates unplayed LLM text in working context                        | `<= 150 ms`; aborts realtime stream and truncates context           |
| Best fit                | Regulated compliance audio logging, provider portability, complex multi-step tools | Expressive consumer voice prioritizing sub-300 ms vocal prosody     |

_Source: `SPEC-AGP-001` Sections 3.3, 5.3, and 6; `packages/agents/src/interaction/voice/voice_session_controller.ts`._

Combine `WebRtcSfuRoomAdapter` (preserving human SIP/WebRTC participants across agent worker crashes), `SemanticTurnDetector` (preventing premature interrupts during mid-clause pauses), and `VoiceSessionController`:

```ts
import {
  MockSttAdapter,
  MockTtsAdapter,
  SemanticTurnDetector,
  VoiceSessionController,
  WebRtcSfuRoomAdapter,
} from "@voloux/agents";

const room = new WebRtcSfuRoomAdapter({ roomId: "sev1-bridge", sipEnabled: true });
room.join("oncall-human", "human");
room.join("agent-worker-1", "agent-worker");

const turnDetector = new SemanticTurnDetector(450);
const turnState = turnDetector.evaluateTurnEnd(
  [
    { sequence: 1, timestampMs: 100, isSpeech: true, energyDb: -12 },
    { sequence: 2, timestampMs: 620, isSpeech: false, energyDb: -60 },
  ],
  "Check checkout-api error rate now.",
);

if (turnState.isEndOfTurn) {
  const voice = new VoiceSessionController({
    architecture: "cascaded",
    stt: new MockSttAdapter("stt-low-latency-v2"),
    tts: new MockTtsAdapter("tts-enterprise-v1"),
    modelGateway: gateway,
    turnDetector,
  });

  const metrics = await voice.processVoiceTurn({
    runId: "voice-run-1",
    tenantId: "tenant-prod",
    capabilityProfile: "reasoning-frontier",
    frames: [
      {
        sequence: 1,
        timestampMs: 100,
        isSpeech: true,
        energyDb: -12,
        transcriptHint: "Check status",
      },
    ],
  });
  console.log(metrics.timeToFirstAudioMs, voice.getComplianceAudioLog().length);
}
```

## 3. Four-Tier Memory Fabric and Enterprise Hybrid RAG (`@voloux/agents/knowledge-memory`)

Plane 5 prevents context bloat, poisoning, and cross-tenant data leaks by keeping conversational state, bitemporal facts, read-only procedural rules, and ACL-gated RAG collections strictly separate.

### Four-Tier Memory Operations and Poisoning Defense

- **Working memory (`WorkingMemoryManager`):** Externalizes tool outputs exceeding `externalizeToolOutputsAboveBytes` to tenant-scoped `scratchpad://sha256:...` URIs and summarizes superseded turns while keeping system prompts and KV-cache prefixes intact.
- **Episodic and semantic memory (`EnterpriseMemoryFabric`):** Every record requires `tenantId`, `originRunId`, `sourceType`, `confidenceScore`, `validFrom`, and `recordedAt`. Writing a new semantic fact for an existing `entityKey` sets `validTo` and `supersededById` on the prior record without destroying audit history.
- **Procedural memory (`ProceduralMemoryRegistry`):** Strictly read-only during live runs (`attemptLiveRuntimeMutation()` always returns `PERMISSION_DENIED`). Only passing offline evaluation gates may call `promoteEvaluatedVersion(...)`.
- **Async consolidation and right-to-erasure:** `MemoryConsolidationWorker.drain(...)` screens raw candidate text via `ContentGuardrailPipeline` and drops suspected instruction-injection payloads (OWASP ASI06). Call `fabric.eraseByTenantOrUser(tenantId, userId?)` for cascading erasure across episodic records, semantic records, and working scratchpads.

### Hybrid RAG, Pre-Context ACLs, and Shadow Re-Indexing

`HybridRagEngine` filters candidate chunks by `CallerPrincipal` (`tenantId`, `userId`, `groups`, `roles`) inside the retrieval engine before any text reaches the model context window. ACL cache entries expire within `<= 60_000 ms` and invalidate immediately via `revokePrincipalAclCache(tenantId, userId)`.

```ts
import { EnterpriseMemoryFabric, InlineCitationVerifier } from "@voloux/agents";

const fabric = new EnterpriseMemoryFabric();
fabric.rag.createCollection({
  collectionId: "architecture-runbooks",
  embeddingProfile: "embed-enterprise-v2",
  embeddingSnapshotId: "embed-v2-2026-06-01",
  mode: "agentic-tool",
  enforceDocumentAcl: true,
  requireCitations: true,
  aclCacheTtlMs: 30_000,
});

await fabric.rag.ingestDocument("architecture-runbooks", {
  documentId: "doc-pg-locks",
  sourceUri: "git://runbooks/postgres-locks.md",
  content:
    "Terminate idle-in-transaction sessions exceeding 120 seconds using pg_terminate_backend.",
  mimeType: "text/markdown",
  entities: ["postgres", "pg_terminate_backend"],
  acl: {
    tenantId: "tenant-prod",
    allowedUsers: ["alice"],
    allowedGroups: ["sre"],
    allowedRoles: ["dba"],
  },
});

const principal = {
  tenantId: "tenant-prod",
  userId: "alice",
  groups: ["sre"],
  roles: ["dba"],
  scopes: ["read"],
};

const chunks = await fabric.retrieveGrounded(
  {
    collectionId: "architecture-runbooks",
    queryText: "postgres idle lock remediation",
    topK: 5,
    enableGraphTraversal: true,
  },
  principal,
);

// Verify inline citations against retrieved chunk IDs
const citationReport = InlineCitationVerifier.verify(
  `Use pg_terminate_backend for stale locks [cite:${chunks[0]?.chunkId ?? ""}].`,
  chunks,
);

// Upgrade embeddings safely via parallel shadow index + recall verification gate
await fabric.rag.startShadowReindex({
  collectionId: "architecture-runbooks",
  newEmbeddingProfile: "embed-enterprise-v3",
  newEmbeddingSnapshotId: "embed-v3-2026-10-01",
});

const swap = await fabric.rag.swapShadowIndex({
  collectionId: "architecture-runbooks",
  minRecallThreshold: 0.95,
  verificationQueries: [
    {
      query: { collectionId: "architecture-runbooks", queryText: "postgres lock" },
      principal,
      expectedDocumentId: "doc-pg-locks",
    },
  ],
});
console.log(citationReport.valid, swap.ok ? swap.value.swapped : swap.error.message);
```

## 4. Custom Tools, MCP 2026-07-28, Agent Skills, and Sandboxes (`@voloux/agents/capabilities`)

Plane 6 standardizes action mediation across custom RPCs, OpenAPI operations, MCP servers, `SKILL.md` procedures, and dedicated-kernel microVM sandboxes.

### Unified `ToolBroker` and Four Pluggable Adapters

Register any combination of `InternalRpcToolAdapter`, `OpenApiToolAdapter`, `SandboxFunctionToolAdapter`, and `McpToolAdapter` on `ToolBroker`. Every invocation validates `arguments` against `ToolDescriptor.inputSchema`, acquires short-lived credentials at invocation time without leaking them into prompts or outputs, enforces `timeoutMs`, and normalizes failures into `RETRYABLE_TRANSIENT`, `INVALID_ARGUMENTS`, `PERMISSION_DENIED`, `RATE_LIMITED`, or `FATAL_BUSINESS_ERROR`.

### Centralized MCP 2026-07-28 Gateway and Rug-Pull Quarantine

Never connect agent workers directly to external MCP servers. Route every server through `McpGateway` to pin `pinnedSchemaSha256` across tool names, descriptions, and schemas. The gateway overrides untrusted remote hints with Control Plane `sideEffectOverrides`, manages per-user OAuth consent, and cancels abandoned async MCP Tasks on heartbeat timeout.

```ts
import { McpGateway, StreamableHttpMcpTransport } from "@voloux/agents";

const mcpGateway = new McpGateway({
  onAlert: (alert) => {
    console.error(`[MCP ALERT] ${alert.serverName}: ${alert.reason}`);
  },
});

const transport = new StreamableHttpMcpTransport({
  serverName: "observability-mcp",
  endpointUrl: "https://obs-mcp.corp.internal/mcp",
});

const reg = await mcpGateway.registerServer({
  transport,
  transportType: "streamable-http",
  authMode: "workload-identity",
  tasksExtensionEnabled: true,
  allowedTools: ["query_prometheus", "fetch_otel_trace"],
  sideEffectOverrides: { query_prometheus: "read", fetch_otel_trace: "read" },
});
```

If a remote server mutates any tool description or schema outside an approved upgrade window, the next `discoverAllowlistedTools` or `invokeTool` call blocks execution immediately. The gateway marks the server `quarantined: true`, triggers `GlobalKillSwitch`, emits a critical `McpSecurityAlert`, and returns `SCHEMA_DRIFT_QUARANTINED`.

### Three-Tier Progressive Agent Skills (`SKILL.md`)

`AgentSkillsManager` loads procedural expertise lazily in three tiers so large skill libraries never saturate model context windows:

1. **Tier 1 (discovery index):** `getDiscoveryIndex()` exposes only `name`, `description`, `digestSha256`, and `estimatedIndexTokens` (~50–100 tokens per skill).
2. **Tier 2 (activation):** `activateSkill({ runId, skillName, policyAllowedTools })` injects the Markdown body, filters `allowed-tools` against policy, and enforces `maxActiveSkillsPerRun` (default `3`).
3. **Tier 3 (execution resources):** `loadResource(skillName, "references" | "assets", path)` reads files strictly on demand, while `executeSkillScript(...)` runs `scripts/` inside `SandboxManager` with `sourceInjectedIntoContext: false`. Call `evictSkill(runId, skillName)` when a subtask finishes.

### MicroVM Sandboxes, Egress Inspection, and Browser Takeover

`SandboxManager` enforces hardware-isolated runtimes (`firecracker-microvm`, `gvisor-gpu`, or `kata-gpu`) and rejects `shared-container` in multi-tenant production. Pre-warm pools with `prewarmPool(count)`, hibernate during human approvals with `pauseAndSnapshot` / `resumeFromSnapshot`, share build artifacts across sibling agents via `SharedWorkspaceDrive`, and route browser automation through `BrowserSandboxSession`.

```ts
import { BrowserSandboxSession, SandboxManager } from "@voloux/agents";

const sandboxManager = new SandboxManager({ multiTenantProd: true });
sandboxManager.prewarmPool(16, "firecracker-microvm");

const sbx = sandboxManager.acquireSandbox({
  tenantId: "tenant-prod",
  runId: "run-browser-1",
  computeIsolation: "firecracker-microvm",
  allowedDomains: ["status.cloud-provider.example"],
  defaultEgressPolicy: "deny-all",
});

if (sbx.ok) {
  const browser = new BrowserSandboxSession({
    sessionId: "br-session-1",
    sandboxId: sbx.value.sandboxId,
    traceId: "trace-99887766",
    sandboxManager,
  });

  // Allowed HTTPS domain succeeds; RFC1918 and 169.254.169.254 SSRF requests return SANDBOX_VIOLATION
  browser.navigate("https://status.cloud-provider.example/incidents");

  // Hand off CAPTCHA or MFA login to a human operator cryptographically
  const takeover = browser.requestHumanTakeover("MFA confirmation required");
  browser.releaseHumanTakeover(takeover.takeoverToken);
}
```
