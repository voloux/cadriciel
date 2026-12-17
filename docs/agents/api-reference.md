[Voloux Documentation Hub](../README.md) / [Agents Platform](./README.md) / API Reference

# Voloux Agents API Reference

This reference documents every public class, factory, interface, option object, error code, and return contract across all 12 submodules of `@voloux/agents`. Every signature matches the canonical TypeScript sources in `packages/agents/src/`.

| Field              | Value                                          |
| ------------------ | ---------------------------------------------- |
| Package Version    | `0.1.0`                                        |
| Specification      | `SPEC-AGP-001 v1.0.0`                          |
| Scope              | Universal contracts, Planes 1–8, Ops, and CLI  |
| Normative Standard | RFC 2119 (`MUST`, `MUST NOT`, `SHOULD`, `MAY`) |

_Source: `packages/agents/package.json`._

## 1. Universal Contracts (`@voloux/agents/contracts`)

All exports in `@voloux/agents/contracts` are pure ES2024 with zero `node:*` imports and zero vendor SDK dependencies. Share this subpath across Node.js backends, web clients, edge workers, and validation pipelines.

### Result Pipeline and Error Builders

Public methods return a discriminated `Result<TValue, TError>` union (`Ok<TValue> | Err<TError>`) for expected operational, validation, security, and budget failures instead of throwing untyped exceptions.

| Symbol             | Signature                                   | Behavior                                                                                                  |
| :----------------- | :------------------------------------------ | :-------------------------------------------------------------------------------------------------------- |
| `ok`               | `ok<TValue>(value: TValue): Ok<TValue>`     | Returns `{ ok: true, value }` preserving literal inference                                                |
| `err`              | `err<TError>(error: TError): Err<TError>`   | Returns `{ ok: false, error }` preserving union narrowing                                                 |
| `isOk` / `isErr`   | `isOk(result)` / `isErr(result)`            | Type predicates narrowing `Result<TValue, TError>`                                                        |
| `createAgentError` | `createAgentError(code, message, options?)` | Builds `AgentPlatformError`; defaults `retryable: true` only for `RETRYABLE_TRANSIENT` and `RATE_LIMITED` |

_Source: `packages/agents/src/contracts/factories/*.ts` and `packages/agents/src/contracts/guards/*.ts`._

### Canonical `AgentErrorCode` Taxonomy (23 Codes)

Every plane emits structured `AgentPlatformError` objects carrying one of 23 canonical error codes.

| Error Code                 | Retryable Default | Originating Plane(s)                      | Typical Trigger and Action                                                 |
| :------------------------- | :---------------- | :---------------------------------------- | :------------------------------------------------------------------------- |
| `BUDGET_EXCEEDED`          | `false`           | Model Gateway, Execution, FinOps          | Run, tenant, or cost-center USD cap reached; halt turn immediately         |
| `RETRYABLE_TRANSIENT`      | `true`            | Model Gateway, Tool Broker                | Upstream 5xx, network reset, or timeout; retry with backoff or failover    |
| `INVALID_ARGUMENTS`        | `false`           | Tool Broker                               | Tool payload failed JSON Schema check; return feedback to model            |
| `PERMISSION_DENIED`        | `false`           | Security, MCP, Execution, Sandbox         | Missing scope, revoked NHI, unconsented OAuth, or live procedural mutation |
| `RATE_LIMITED`             | `true`            | Model Gateway, Tool Broker                | Upstream HTTP 429; trip circuit breaker and route to fallback              |
| `FATAL_BUSINESS_ERROR`     | `false`           | Tool Broker, A2A, Execution               | Non-retryable downstream failure; abort or run compensating branch         |
| `KILL_SWITCH_ACTIVE`       | `false`           | Security, MCP, Execution                  | Active `run`, `agentSpec`, `mcpServer`, or `tenant` kill-switch triggered  |
| `SCHEMA_DRIFT_QUARANTINED` | `false`           | MCP Gateway, Skills                       | Remote MCP schema or skill digest mutated; server quarantined              |
| `POLICY_DENIED`            | `false`           | Control Plane, Policy Engine, Improvement | Monotonic narrowing breach, prompt injection, or rejected candidate diff   |
| `APPROVAL_REQUIRED`        | `false`           | Execution, Improvement                    | Destructive tool or candidate diff requires signed human sign-off          |
| `LOOP_DETECTED`            | `false`           | Execution                                 | Consecutive identical tool calls reached `maxIdenticalToolCalls`           |
| `CYCLE_DETECTED`           | `false`           | Execution (A2A)                           | Target agent already appears in `HandoffEnvelope.visitedAgents`            |
| `MAX_STEPS_EXCEEDED`       | `false`           | Execution                                 | Active step counter reached `spec.runtime.maxSteps`                        |
| `MAX_WALL_CLOCK_EXCEEDED`  | `false`           | Execution                                 | Elapsed run seconds exceeded `spec.runtime.maxWallClockSeconds`            |
| `SANDBOX_VIOLATION`        | `false`           | Sandbox, Egress Proxy, Workspace          | Shared container in prod, path traversal, host escape, or SSRF egress      |
| `COMPLIANCE_VIOLATION`     | `false`           | Compliance, Control Plane                 | Prohibited EU AI Act tier, missing CMEK, or broken artifact SHA-256        |
| `DATA_RESIDENCY_VIOLATION` | `false`           | Security, Model Gateway                   | No endpoint satisfies `dataResidencyRegions`                               |
| `ZDR_VIOLATION`            | `false`           | Security, Model Gateway                   | Endpoint lacks verified Zero-Data-Retention certification                  |
| `VALIDATION_ERROR`         | `false`           | Control Plane, Registry, Operations       | Malformed YAML/JSON, rolling model alias, or invalid configuration         |
| `NOT_FOUND`                | `false`           | Registry, Execution, Capabilities         | Unknown artifact digest, run checkpoint, ticket, or MCP server             |
| `CONFLICT`                 | `false`           | Promotion, Browser, Improvement           | Insufficient rollback history, active human takeover, or state conflict    |
| `MCP_TASK_ABANDONED`       | `false`           | MCP Gateway                               | Async MCP Task missed heartbeat timeout and received formal cancel         |
| `NEEDS_RECONCILIATION`     | `false`           | Execution (Idempotency)                   | Uncertain crash during a `nonIdempotentWrite` tool call; escalate to human |

_Source: `packages/agents/src/contracts/types/agent_error_code.ts` and `packages/agents/src/contracts/factories/create_agent_error.ts`._

### Section 4.2 Provider-Agnostic Boundary Interfaces

Five strict interfaces isolate agent business logic from providers, tools, storage engines, and policy runtimes.

| Interface            | Key Members                                                                                                                                                                                | Role                                                          |
| :------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------ |
| `ModelGateway`       | `invoke(req: InferenceRequest, signal: AbortSignal): AsyncIterable<InferenceChunk>`, `embed(profile, inputs): Promise<EmbeddingBatch>`                                                     | Vendor-neutral streaming inference, reasoning, and embeddings |
| `ToolDescriptor`     | `id`, `version`, `source`, `description`, `inputSchema`, `outputSchema?`, `sideEffectClass`, `idempotencyRequired`, `nonIdempotentWrite?`, `authMode?`, `timeoutMs`, `pinnedSchemaSha256?` | Canonical schema across custom, MCP, RAG, and A2A tools       |
| `PolicyEngine`       | `evaluateCheckpoint(ctx: PolicyEvaluationContext): Promise<PolicyDecision>`                                                                                                                | Out-of-band evaluation at five lifecycle checkpoints          |
| `MemoryAndRagFabric` | `recallMemory(query)`, `enqueueConsolidation(runId, tenantId)`, `retrieveGrounded(query, callerPrincipal)`                                                                                 | Tenant-scoped persistent memory and ACL-filtered hybrid RAG   |
| `HandoffEnvelope`    | `parentRunId`, `delegationDepth`, `visitedAgents`, `objective`, `artifactUris`, `remainingBudgetUsd`, `deadlineEpochMs`, `attenuatedScopes`                                                | Bounded, attenuated multi-agent task delegation contract      |

_Source: `packages/agents/src/contracts/types/*.ts`._

### Clocks, ID Generators, and YAML Parser

Inject `ClockPort` and `IdGeneratorPort` for deterministic testing and replay. Parse both JSON and Section 4.1 YAML manifests with `AgentSpecYamlParser`.

| Class                      | Methods                                                                              | Notes                                                      |
| :------------------------- | :----------------------------------------------------------------------------------- | :--------------------------------------------------------- |
| `SystemClock`              | `nowMs()`, `nowIso()`                                                                | Production wall-clock implementation                       |
| `DeterministicClock`       | `constructor(initialMs?)`, `nowMs()`, `nowIso()`, `advance(deltaMs)`, `set(epochMs)` | Defaults `initialMs` to `1_797_436_800_000`                |
| `DeterministicIdGenerator` | `nextId(prefix?)`                                                                    | Emits sequential `${prefix}_000001` IDs                    |
| `AgentSpecYamlParser`      | `static parse(source: string)`                                                       | Pure ES2024 JSON and YAML subset parser returning `Result` |

_Source: `packages/agents/src/contracts/clocks/*.ts` and `packages/agents/src/contracts/parsers/agent_spec_yaml_parser.ts`._

## 2. Plane 1: Control and Configuration (`@voloux/agents/control-plane`)

Plane 1 validates declarative manifests, merges five-level policies with monotonic narrowing, pins SHA-256 artifacts, manages canary or shadow promotions, and brokers short-lived credentials.

| Class                   | Key Methods                                                                                                                                                   | Return Contract and Guarantees                                                                                                              |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------ |
| `AgentSpecValidator`    | `parseAndValidate(source, { environment? })`, `validateObject(raw, { environment? })`, `exportJsonSchema()`                                                   | Rejects prohibited EU AI Act tiers, `:latest` tags in `prod`, unpinned MCP servers, fast-path write tools, and `shared-container` in `prod` |
| `LayeredConfigResolver` | `resolve({ organization, workspace?, environment?, agentSpec?, runOverride? })`                                                                               | Enforces monotonic safety narrowing across all five precedence levels                                                                       |
| `ArtifactRegistry`      | `publish({ kind, name, version, content })`, `resolve(ref, environment, kind?)`, `listArtifacts(kind?)`                                                       | Stores SHA-256 content-addressed artifacts; rejects `:latest` in `prod` and verifies hash integrity                                         |
| `PromotionController`   | `promote(...)`, `routeRequest(agentName, env, runId)`, `dispatchWithShadow(...)`, `rollback(agentName, env, targetDigest?)`, `getShadowStats(digest)`         | Deterministic canary bucketing, async shadow mirroring, and instant rollback with elapsed time                                              |
| `SecretBroker`          | `storeSecret(name, value)`, `grantUserOAuthConsent(userId, server, scopes)`, `acquireWorkloadLease(...)`, `exchangeUserOAuthToken(...)`, `scrubSecrets(text)` | Enforces `spiffe://` or `oidc://` NHI, caps lease TTLs, verifies user OAuth consent, and scrubs leaked values                               |

_Source: `packages/agents/src/control-plane/**/*.ts`._

## 3. Plane 2: Model and Inference Gateway (`@voloux/agents/model-gateway`)

Plane 2 routes logical capability profiles to pinned dated model snapshots, tracks endpoint health, strips incompatible vendor metadata during failover, and enforces exact spend limits.

| Class or Interface                | Key Methods and Properties                                                                                                                                   | Behavior and Defaults                                                                                                             |
| :-------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `CapabilityProfileRegistry`       | `registerProfile(name, endpoints, { allowUnpinnedSnapshots? })`, `getEndpoints(name)`, `listProfiles()`                                                      | Rejects rolling aliases (`-latest`, `-stable`, `-preview`, `-edge`) and enforces dated or semver snapshot IDs                     |
| `ProviderHealthTracker`           | `recordSuccess(id, ttftMs, interTokenMs)`, `recordFailure(id, httpStatus?)`, `isAvailable(id)`, `scoreEndpoint(endpoint, strategy?)`, `getSnapshot(id)`      | Defaults `failureThreshold: 2`, `openDurationMs: 30_000`; trips immediately on HTTP `429` or `5xx`                                |
| `NormalizedModelGateway`          | `registerAdapter(adapter)`, `setTenantBudgetLimit(tenantId, maxUsd)`, `getTenantSpendUsd(tenantId)`, `invoke(req, signal)`, `embed(profile, inputs)`         | Applies ZDR/region filters, sticky cache affinity, thinking-signature and extension stripping on failover, and exact turn costing |
| `OpenAiCompatibleProviderAdapter` | `constructor({ providerId, modelFamily, baseUrl, getAuthHeader, fetchImpl? })`, `invokeStream(...)`, `embed(...)`                                            | Translates Canonical IR to OpenAI-compatible `/v1/chat/completions` and `/v1/embeddings` payloads                                 |
| `MockModelProviderAdapter`        | `constructor({ providerId, modelFamily, handler?, failHttpStatus?, failMidStream?, delayMs? })`, `setFault(...)`, `setHandler(...)`, `getReceivedRequests()` | Deterministic local and chaos testing provider                                                                                    |
| `AsyncBatchInferenceQueue`        | `constructor({ gateway, clock?, discountFactor? })`, `enqueue(...)`, `processJob(jobId)`, `getJob(jobId)`                                                    | Defaults `discountFactor: 0.5` for asynchronous offline jobs                                                                      |

_Source: `packages/agents/src/model-gateway/**/*.ts`._

## 4. Plane 3: Interaction and Media (`@voloux/agents/interaction`)

Plane 3 handles AG-UI event streams, declarative generative UI validation, client modality fallback, WebRTC SFU/SIP voice rooms, semantic end-of-turn detection, and barge-in cancellation.

| Class                        | Key Methods                                                                                                                                              | Behavior                                                                                                                                                      |
| :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AgUiStreamController`       | `emit(event)`, `emitStateDelta(runId, operations)`, `dispatchUserAction(action)`, `subscribeEvents(fn)`, `subscribeUserActions(fn)`, `getEvents(runId?)` | Bidirectional event bus for 10 `AgUiEvent` variants and five `AgUiUserAction` types                                                                           |
| `GenerativeUiValidator`      | `static validate(spec)`                                                                                                                                  | Validates `a2ui`, `open-json-ui`, and `mcp-apps` against 13 allowlisted components; blocks `<script>`, `<iframe>`, `javascript:`, `on*=` handlers, and `eval` |
| `ClientCapabilityNegotiator` | `static negotiateUiPayload(spec, capabilities)`, `static negotiateVoiceMode(requested, capabilities)`                                                    | Degrades unsupported UI specs to Markdown and unsupported voice sessions to `"text-fallback"`                                                                 |
| `WebRtcSfuRoomAdapter`       | `join(participantId, role)`, `simulateWorkerCrashAndReconnect(oldId, newId)`, `listConnectedParticipants()`                                              | Decouples agent workers from human participants so worker crashes preserve active calls                                                                       |
| `SemanticTurnDetector`       | `constructor(minSilenceMs?)`, `evaluateTurnEnd(frames, partialTranscript)`                                                                               | Defaults `minSilenceMs: 450`; distinguishes mid-clause pauses (`"and"`, `"but"`, `","`, `"..."`) from completed utterances                                    |
| `VoiceSessionController`     | `processVoiceTurn(input)`, `triggerBargeIn()`, `getWorkingContext()`, `getComplianceAudioLog()`                                                          | Supports `"cascaded"` (STT -> `ModelGateway` -> TTS) and `"native-speech-to-speech"`, logging audio transcripts and truncating unplayed text on barge-in      |

_Source: `packages/agents/src/interaction/**/*.ts`._

## 5. Plane 4: Execution and Orchestration (`@voloux/agents/execution`)

Plane 4 schedules stateless fast-path and durable checkpointed runs across six archetypes, enforces deterministic idempotency, manages signed HITL approvals, schedules 30-day waits, and routes A2A v1.0 delegations.

| Class                     | Key Methods                                                                                                                                                                                      | Behavior and Invariants                                                                                                                        |
| :------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| `AgentExecutionEngine`    | `constructor(options)`, `execute(input: AgentRunInput)`, `cancelRun(runId)`                                                                                                                      | Dual-path execution across all six archetypes; enforces kill-switch, policies, budgets, loop detection, HITL, C2PA, WORM audit, and OTel spans |
| `InMemoryCheckpointStore` | `save(checkpoint)`, `loadLatest(runId)`, `loadHistory(runId)`, `listRunIds()`                                                                                                                    | Deep-clones step snapshots for crash-safe resumption and time-travel replay                                                                    |
| `IdempotencyLedger`       | `static deriveKey({ tenantId, runId, stepIndex, toolCallId })`, `getCommitted(key)`, `markDispatchedNonIdempotent(key)`, `needsHumanReconciliation(key)`, `commit(key, result)`                  | Produces deterministic SHA-256 keys; escalates uncertain `nonIdempotentWrite` crashes instead of blindly retrying                              |
| `HitlApprovalManager`     | `createTicket(...)`, `signDecision(...)`, `submitSignedDecision(signed)`, `getTicket(id)`, `getDecision(id)`                                                                                     | HMAC-SHA256 signs and verifies `"approved"`, `"edited"`, or `"rejected"` human actions using constant-time comparison                          |
| `TriggerScheduler`        | `scheduleTrigger(...)`, `deliverSignal(signalName)`, `pollDueJobs()`, `getJob(jobId)`                                                                                                            | Supports durable sleeps and external signal waits up to `MAX_DURABLE_WAIT_MS` (30 days)                                                        |
| `A2aProtocolBus`          | `signAgentCard(unsigned)`, `registerAgent(card, handler)`, `verifyAgentCard(card)`, `discoverAgents(capability?)`, `delegateTask(...)`, `cascadeCancelParentRun(parentRunId)`, `getTask(taskId)` | Enforces mTLS/NHI signed cards, strict-subset scope/budget/deadline attenuation, cycle detection, and cascading parent cancellation            |

_Source: `packages/agents/src/execution/**/*.ts`._

## 6. Plane 5: Knowledge and Memory Fabric (`@voloux/agents/knowledge-memory`)

Plane 5 separates working, episodic, semantic, and procedural memory from ACL-enforced hybrid RAG retrieval.

| Class                       | Key Methods                                                                                                                                                                                                                       | Behavior and Invariants                                                                                                                                              |
| :-------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EnterpriseMemoryFabric`    | `writeFact(...)`, `recallMemory(query)`, `enqueueConsolidation(runId, tenantId)`, `retrieveGrounded(query, principal)`, `eraseByTenantOrUser(tenantId, userId?)`                                                                  | Enforces `tenantId` partitioning, bitemporal `validTo` supersession on `entityKey` collisions, TTL expiry, and cascading erasure receipts                            |
| `WorkingMemoryManager`      | `compact(input)`, `readScratchpad(uri, tenantId)`, `eraseScratchpad(tenantId, userId?)`, `static estimateTokens(messages)`                                                                                                        | Externalizes oversized tool outputs to `scratchpad://sha256:...` and summarizes superseded turns while preserving system/KV-cache prefixes                           |
| `ProceduralMemoryRegistry`  | `promoteEvaluatedVersion(...)`, `attemptLiveRuntimeMutation()`, `getByRef(ref)`, `getLatest(name)`                                                                                                                                | Strictly read-only during live runs; accepts updates only when `gatePassed === true`                                                                                 |
| `MemoryConsolidationWorker` | `enqueue(job)`, `getPendingCount()`, `drain(commitRecord)`                                                                                                                                                                        | Screens candidate memories through `ContentGuardrailPipeline` and drops injection payloads (ASI06)                                                                   |
| `HybridRagEngine`           | `createCollection(spec)`, `ingestDocument(collectionId, doc)`, `startShadowReindex(...)`, `swapShadowIndex(...)`, `revokePrincipalAclCache(tenantId, userId)`, `retrieve(query, principal)`, `buildAgenticRagTools(collectionId)` | Combines dense cosine + BM25 via RRF, optional reranker, 1-hop entity graph boost, pre-context ACLs (`MAX_ACL_CACHE_TTL_MS = 60_000`), and recall-gated shadow swaps |
| `InlineCitationVerifier`    | `static verify(responseText, retrievedChunks)`                                                                                                                                                                                    | Validates `[cite:chunkId]` tags against retrieved chunks and computes `groundednessScore`                                                                            |

_Source: `packages/agents/src/knowledge-memory/**/*.ts`._

## 7. Plane 6: Capability and Sandbox (`@voloux/agents/capabilities`)

Plane 6 unifies internal, OpenAPI, sandbox, and MCP tools behind strict schemas, pins MCP server schemas against rug-pull attacks, loads `SKILL.md` bundles progressively, and isolates untrusted execution in microVMs.

| Class                                                   | Key Methods                                                                                                                                                                                                                                                                | Behavior and Invariants                                                                                                                               |
| :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ToolBroker`                                            | `registerAdapter(adapter)`, `registerTool(descriptor, adapterKind, { secretName? })`, `getTool(id)`, `listTools()`, `invoke(input)`                                                                                                                                        | Validates JSON Schema inputs, brokers per-call credentials, enforces timeouts, classifies five error categories, and scrubs secrets                   |
| Tool Adapters                                           | `InternalRpcToolAdapter`, `OpenApiToolAdapter`, `SandboxFunctionToolAdapter`, `McpToolAdapter`                                                                                                                                                                             | Four pluggable backends implementing `ToolExecutionAdapter`                                                                                           |
| `McpGateway`                                            | `static computeSchemaSha256(tools)`, `registerServer(...)`, `discoverAllowlistedTools(server)`, `invokeTool(...)`, `startAsyncTask(...)`, `pollOrCancelAbandonedTask(server, taskId)`, `fetchVerifiedSkillOverMcp(...)`, `fetchMcpAppResource(...)`, `getSecurityAlerts()` | Enforces MCP `2026-07-28`, quarantines servers on any `pinnedSchemaSha256` drift, overrides untrusted remote hints, and cancels abandoned async tasks |
| `StreamableHttpMcpTransport` / `MockMcpServerTransport` | `listTools()`, `callTool(...)`, plus mock task/skill/app/rug-pull helpers                                                                                                                                                                                                  | Stateless JSON-RPC 2.0 HTTP transport and deterministic test transport                                                                                |
| `SkillPackageParser` & `AgentSkillsManager`             | `parseSkillMd(...)`, `registerSkillFromMd(...)`, `getDiscoveryIndex()`, `activateSkill(...)`, `loadResource(...)`, `executeSkillScript(...)`, `evictSkill(...)`                                                                                                            | Three-tier progressive disclosure, `MAX_RECOMMENDED_BODY_TOKENS = 5000`, `maxActiveSkillsPerRun` default `3`, and sandbox-only script execution       |
| `SandboxManager`                                        | `prewarmPool(count, isolation?)`, `acquireSandbox(...)`, `executeCommand(...)`, `requestEgress(...)`, `pauseAndSnapshot(id)`, `resumeFromSnapshot(snapshotId)`, `terminateByRun(runId)`                                                                                    | Rejects `shared-container` in multi-tenant production, blocks host escapes, and snapshots memory plus workspace files                                 |
| `EgressInspectingProxy`                                 | `inspectAndAuthorize(...)`, `getBlockedAttempts()`                                                                                                                                                                                                                         | Default-deny domain allowlist, HTTPS TLS policy, RFC1918/loopback/metadata SSRF blocking, and outbound secret DLP                                     |
| `SharedWorkspaceDrive`                                  | `createWorkspace(id, tenantId, agents)`, `writeFile(...)`, `readFile(...)`                                                                                                                                                                                                 | Versioned multi-agent workspace with tenant/agent authorization and path-traversal prevention                                                         |
| `BrowserSandboxSession`                                 | `navigate(url)`, `performAction(...)`, `requestHumanTakeover(reason)`, `releaseHumanTakeover(token)`, `storeEncryptedAuthProfile(...)`, `getReadOnlyLiveStreamUrl()`, `getActionRecording()`                                                                               | Enforces egress proxy on navigation, pauses agent clicks during takeover, and tags recordings with OTel `traceId`                                     |

_Source: `packages/agents/src/capabilities/**/*.ts`._

## 8. Plane 7: Security and Compliance (`@voloux/agents/security-compliance`)

Plane 7 executes deterministically out of band with zero dependencies on runtime planes.

| Class                       | Key Methods                                                                                                                           | Security and Compliance Guarantee                                                                                                      |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------- |
| `NhiIdentityService`        | `registerAgentNhi(...)`, `revokeAgentNhi(nhiId)`, `mintDualSubjectToken(...)`, `verifyDualSubjectToken(token)`, `revokeToken(jti)`    | Issues HMAC-SHA256 dual-subject tokens scoped to `userScopes ∩ agentLeastAgencyScopes` (TTL clamped to 1 s–3,600 s)                    |
| `ContentGuardrailPipeline`  | `registerDynamicSecret(secret)`, `scanText(input, options?)`, `sanitizeValue(value, options?)`, `validateJsonSchema(payload, schema)` | Detects AWS/OpenAI/GitHub/PEM/JWT secrets, high-entropy strings (`>= 4.6` bits), Luhn cards, SSN/email/phone PII, and prompt injection |
| `DeterministicPolicyEngine` | `constructor(options?)`, `addRule(rule)`, `evaluateCheckpoint(ctx)`                                                                   | Evaluates priority-ordered custom rules plus built-in rules across all five checkpoints                                                |
| `ComplianceRegistry`        | `registerAgentCompliance(manifest)`, `getRecord(name, version)`                                                                       | Rejects `"prohibited"` EU AI Act tier and enforces `>= 180` days audit retention on `"high-risk"` agents                               |
| `C2paProvenanceService`     | `createDisclosureNotice(agentName, custom?)`, `signArtifact(...)`, `verifyCredential(credential, content)`                            | Emits EU AI Act Article 50 disclosures and tamper-evident C2PA Content Credentials                                                     |
| `WormAuditLedger`           | `record(...)`, `getEntries(filter?)`, `verifyIntegrity(entries?)`                                                                     | SHA-256 hash-chained append-only ledger (`MIN_HIGH_RISK_RETENTION_DAYS = 180`, `HIGH_ASSURANCE_RETENTION_DAYS = 730`)                  |
| `DataResidencyGuard`        | `static validateEndpoint(endpoint, policy)`                                                                                           | Enforces `allowedRegions`, `zdrProvidersOnly`, and `cmekKeyId` support                                                                 |
| `GlobalKillSwitch`          | `trigger(...)`, `release(scope, targetId, by)`, `checkBlocked(targets)`, `subscribe(listener)`, `listActive()`                        | Immediate pub/sub halt across `"run"`, `"agentSpec"`, `"mcpServer"`, and `"tenant"` scopes                                             |

_Source: `packages/agents/src/security-compliance/**/*.ts`._

## 9. Plane 8: Observability, Evaluation, and Improvement (`@voloux/agents/observability-eval`)

Plane 8 instruments every step with OpenTelemetry GenAI spans, validates telemetry schemas, evaluates multi-step trajectories, and governs offline self-improvement diffs.

| Class                       | Key Methods                                                                                                                                        | Capabilities                                                                                                                                                                       |
| :-------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OtelGenAiTracer`           | `newTraceId()`, `newSpanId()`, `recordSpan(...)`, `attachSpanAttributes(spanId, extra)`, `getSpans(traceId?)`, `getMetrics()`                      | Records nested `invoke_agent`, `chat`, `execute_tool`, and `embeddings` spans plus `duration` (`s`) and `token.usage` (`{token}`) histograms; defaults `captureRawPayloads: false` |
| `OtelWeaverValidator`       | `static validate(spans, metrics)`                                                                                                                  | Validates required `gen_ai.*` attributes, metric units, non-negative timings, and zero leaked secrets                                                                              |
| `SemanticDriftClassifier`   | `classifyAndAttach(input)`                                                                                                                         | Scores `goalAdherence`, `citationGroundedness`, and `userFrustration`, attaches `gen_ai.drift.*` attributes, and invokes `onEscalate`                                              |
| `TrajectoryEvaluator`       | `evaluate(input)`, `evaluatePromotionGate(input)`                                                                                                  | Evaluates six dimensions across four grader classes; rejects same-family LLM judges to prevent self-preference bias                                                                |
| `GovernedImprovementEngine` | `rejectLiveSelfMutation()`, `ingestFeedback(signal)`, `generateCandidateDiff(...)`, `evaluateAndStageCanary(...)`, `evaluateLiveCanaryHealth(...)` | Constrains diffs to four bounded surfaces (`procedural-memory`, `skills`, `routing-weights`, `retrieval-tuning`) with automatic canary rollback                                    |

_Source: `packages/agents/src/observability-eval/**/*.ts`._

## 10. Operations, Conformance, and CLI

Three operational modules assemble local environments, enforce tenancy and FinOps controls, run Section 6 benchmarks, and power the CLI binary.

| Subpath and Symbol                                      | Key Methods                                                                                                                                             | Purpose                                                                                               |
| :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------------------- |
| `@voloux/agents/operations`: `createLocalAgentPlatform` | `createLocalAgentPlatform({ clock?, captureRawPayloads? })`                                                                                             | Returns a wired `LocalAgentPlatform` spanning all eight planes with zero cloud dependencies           |
| `@voloux/agents/operations`: `TenantIsolationManager`   | `configureTenant(config)`, `getTenantConfig(id)`, `resolveStoragePartition(id)`                                                                         | Enforces `pooled-logical`, `dedicated-data-plane`, and `air-gapped-sovereign` requirements            |
| `@voloux/agents/operations`: `FinOpsLedger`             | `setBudgetQuota(tenant, cc, limitUsd)`, `recordUsage(entry)`, `getSpendByTenantAndCostCenter(...)`, `getAlerts()`, `exportBillingFeed("json" \| "csv")` | Emits 70% and 90% soft alerts and enforces hard 100% quota cutoffs                                    |
| `@voloux/agents/operations`: `HaReplicationCoordinator` | `validateActiveActiveTopology()`, `replicateState(checkpoints, audit)`, `executeRegionFailoverDrill(audit, recoverySec?)`                               | Verifies `>= 3` AZs, distinct regions, `RPO <= 60 s`, `RTO <= 900 s`, and replicated WORM integrity   |
| `@voloux/agents/operations`: `TrajectoryReplayDebugger` | `pullRedactedHistory(runId)`, `forkAndReplay(input)`                                                                                                    | Redacts PII from checkpoints and diffs forked executions with modified prompts or capability profiles |
| `@voloux/agents/conformance`                            | `runAllVerificationSuites()` plus nine individual `run*Suite()` functions                                                                               | Black-box verification of all Section 6 quantitative acceptance targets                               |
| `@voloux/agents/cli`                                    | `AgentsCliRunner.run(args)`, `PlaneBoundaryAuditor.auditSrcDirectory(srcDir)`                                                                           | CLI commands (`help`, `lint`, `schema`, `skill inspect`, `verify`, `audit boundaries`)                |

_Source: `packages/agents/src/operations/**/*.ts`, `packages/agents/src/conformance/**/*.ts`, and `packages/agents/src/cli/**/*.ts`._
