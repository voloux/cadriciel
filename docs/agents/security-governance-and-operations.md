[Voloux Documentation Hub](../README.md) / [Agents Platform](./README.md) / Security, Governance, and Operations

# Security, Governance, Regulatory Compliance, and Enterprise Operations

This guide covers Control Plane GitOps governance, five-level monotonic configuration inheritance, managed Non-Human Identity (NHI), and deterministic out-of-band policy enforcement. It also documents OWASP Agentic Top 10 mitigations, EU AI Act Article 12 and Article 50 controls, FinOps chargeback, multi-region High Availability, and the `voloux-agents` CLI.

## 1. Control Plane, `AgentSpec` Manifests, and Staged Promotion (`@voloux/agents/control-plane`)

The Control Plane eliminates configuration sprawl by treating every agent manifest, prompt template, `SKILL.md` bundle, procedural heuristic, and policy set as an immutable SHA-256 content-addressed artifact.

### Five-Level Monotonic Configuration Inheritance

`LayeredConfigResolver.resolve` evaluates configuration across five precedence tiers from lowest (`organization`) to highest (`runOverride`). Higher tiers may only narrow safety boundaries; any attempt to relax an organization or workspace guardrail returns `POLICY_DENIED`.

| Precedence Level | Resolver Layer Key | Monotonic Narrowing Rule                                                                                                               |
| :--------------- | :----------------- | :------------------------------------------------------------------------------------------------------------------------------------- |
| 1 (Lowest)       | `organization`     | Establishes baseline enterprise ceilings, allowlists, and redaction floors                                                             |
| 2                | `workspace`        | Must stay at or below organization budgets, steps, wall clock, and delegation depth                                                    |
| 3                | `environment`      | Tightens `dev`, `staging`, or `prod` constraints without relaxing parent rules                                                         |
| 4                | `agentSpec`        | Applies manifest-level ceilings, allowlists, and additional human-approval triggers                                                    |
| 5 (Highest)      | `runOverride`      | Per-run caller tightening only; cannot disable `zdrProvidersOnly`, `requireCitations`, `deny-all` egress, or weaken `piiRedactionMode` |

_Source: `packages/agents/src/control-plane/config/layered_config_resolver.ts`._

```ts
import { ArtifactRegistry, LayeredConfigResolver, PromotionController } from "@voloux/agents";

const resolved = LayeredConfigResolver.resolve({
  organization: {
    maxCostUsd: 20,
    maxSteps: 50,
    piiRedactionMode: "strict",
    zdrProvidersOnly: true,
    allowedTools: ["query_prometheus", "create_postmortem_ticket", "rollback_deployment"],
    humanApprovalRequiredFor: ["destructive"],
    networkEgressDefaultPolicy: "deny-all",
  },
  workspace: { maxCostUsd: 10, maxSteps: 40 },
  agentSpec: {
    maxCostUsd: 6,
    allowedTools: ["query_prometheus", "create_postmortem_ticket"],
    humanApprovalRequiredFor: ["destructive", "external-comms"],
  },
  runOverride: { maxCostUsd: 2, maxSteps: 12 },
});

const registry = new ArtifactRegistry();
const v1 = registry.publish({
  kind: "agent-spec",
  name: "incident-commander",
  version: "1.0.0",
  content: "spec-v1-yaml",
});
const v2 = registry.publish({
  kind: "agent-spec",
  name: "incident-commander",
  version: "2.0.0",
  content: "spec-v2-yaml",
});

// Production resolves only exact SHA-256 digests; ":latest" is rejected in "prod"
const promo = new PromotionController();
promo.promote({ agentName: "incident-commander", environment: "prod", digest: v1.digestSha256 });
promo.promote({
  agentName: "incident-commander",
  environment: "prod",
  digest: v2.digestSha256,
  canaryDigest: v1.digestSha256,
  canaryTrafficPercent: 10,
  shadowDigest: v1.digestSha256,
});

// Instant rollback to any prior digest (< 60s SLA)
const rollbackRes = promo.rollback("incident-commander", "prod", v1.digestSha256);
```

## 2. Managed NHI, Dual-Subject Tokens, and Out-of-Band Policy Engine (`@voloux/agents/security-compliance`)

Prompt text never enforces security boundaries. Plane 7 runs deterministically outside the model context window across identity, content scanning, policy checkpoints, compliance registries, audit storage, and global kill-switches.

### Managed Non-Human Identity and Least Agency

Every deployed agent receives a dedicated `spiffe://` or `oidc://` identity through `NhiIdentityService.registerAgentNhi`. When an agent acts on behalf of a human user, `mintDualSubjectToken` issues a short-lived HMAC-SHA256 signed token carrying `actor = agentNhi` and `subject = userId`, with `effectiveScopes` restricted strictly to `userScopes ∩ agentLeastAgencyScopes`.

```ts
import {
  ContentGuardrailPipeline,
  DeterministicPolicyEngine,
  NhiIdentityService,
} from "@voloux/agents";

const nhi = new NhiIdentityService();
nhi.registerAgentNhi({
  nhiId: "spiffe://corp.local/ns/sre/agent/incident-commander",
  agentName: "incident-commander",
  tenantId: "tenant-prod",
  leastAgencyScopes: ["metrics:read", "tickets:write"],
});

const tokenRes = nhi.mintDualSubjectToken({
  actorNhi: "spiffe://corp.local/ns/sre/agent/incident-commander",
  subjectUserId: "alice",
  tenantId: "tenant-prod",
  userScopes: ["metrics:read", "billing:admin"],
  ttlSeconds: 300,
});
// tokenRes.value.effectiveScopes === ["metrics:read"]

// Author a custom deterministic out-of-band policy rule at priority 10
const guardrails = new ContentGuardrailPipeline();
const policyEngine = new DeterministicPolicyEngine({
  guardrails,
  humanApprovalRequiredFor: ["destructive", "external-comms"],
  piiRedactionMode: "strict",
  allowedToolIds: ["internal://k8s-ops/rollback@v3", "mcp://obs/query_prometheus"],
});

policyEngine.addRule({
  id: "custom.block_friday_deploys",
  checkpoints: ["tool_dispatch"],
  priority: 10,
  evaluate: (ctx) => {
    if (ctx.tool?.id.includes("deploy") && ctx.tenantId === "tenant-prod") {
      return {
        effect: "require_approval",
        ruleId: "custom.block_friday_deploys",
        reason: "Production deploy actions require SRE lead approval.",
      };
    }
    return null;
  },
});
```

### Five Deterministic Policy Checkpoints

`DeterministicPolicyEngine.evaluateCheckpoint` evaluates priority-ordered custom rules first, then applies built-in deterministic controls at each lifecycle checkpoint:

1. **`ingress`:** Blocks prompt injection and delimiter spoofing (`deny`); redacts secrets, Luhn payment cards, high-entropy strings, and PII (`redact`).
2. **`retrieval`:** Screens retrieved RAG chunks for indirect instruction injection before they enter the prompt (`deny`).
3. **`tool_dispatch`:** Verifies allowlist membership and validates arguments against `ToolDescriptor.inputSchema`. Routes `destructive` or policy-flagged tools to signed human approval (`require_approval`).
4. **`egress`:** Redacts leaked broker secrets, API keys, and PII from final model outputs (`redact`).
5. **`memory_write`:** Blocks suspected memory-poisoning payloads (`deny`) and scrubs sensitive values prior to persistent storage (`redact`).

## 3. OWASP Top 10 for Agentic Applications (2026) Control Matrix

Every OWASP Agentic Top 10 risk (`ASI01`–`ASI10`) maps to concrete deterministic classes and error codes inside `@voloux/agents`.

| OWASP ID | Threat Category                | Deterministic `@voloux/agents` Controls                                                                                | Enforced Error Code(s)                                                         |
| :------- | :----------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------- |
| `ASI01`  | Agent Goal Hijack              | `ContentGuardrailPipeline.INJECTION_PATTERNS`, `DeterministicPolicyEngine` (`ingress`, `retrieval`)                    | `POLICY_DENIED`                                                                |
| `ASI02`  | Tool Misuse and Exploitation   | `ToolBroker` JSON Schema check, `DeterministicPolicyEngine` allowlists, `HitlApprovalManager`                          | `INVALID_ARGUMENTS`, `PERMISSION_DENIED`, `APPROVAL_REQUIRED`                  |
| `ASI03`  | Identity and Privilege Abuse   | `NhiIdentityService` dual-subject intersection, `A2aProtocolBus` strict-subset attenuation                             | `PERMISSION_DENIED`                                                            |
| `ASI04`  | Agentic Supply Chain           | `ArtifactRegistry` SHA-256 digests, `McpGateway` `pinnedSchemaSha256` quarantine, `AgentSkillsManager` digest check    | `SCHEMA_DRIFT_QUARANTINED`, `POLICY_DENIED`                                    |
| `ASI05`  | Unexpected Code Execution      | `SandboxManager` dedicated-kernel microVMs, host-escape regex, `EgressInspectingProxy` default-deny                    | `SANDBOX_VIOLATION`                                                            |
| `ASI06`  | Memory and Context Poisoning   | `MemoryConsolidationWorker` injection screening, bitemporal `validTo` provenance, read-only `ProceduralMemoryRegistry` | `POLICY_DENIED`, `PERMISSION_DENIED`                                           |
| `ASI07`  | Insecure Inter-Agent Comms     | `A2aProtocolBus` signed `A2aAgentCard`, mTLS thumbprint and NHI checks, typed `HandoffEnvelope`                        | `PERMISSION_DENIED`, `CYCLE_DETECTED`                                          |
| `ASI08`  | Cascading Failures             | `ProviderHealthTracker` circuit breakers, `maxSteps`/`maxCostUsd`/loop ceilings, `GlobalKillSwitch`                    | `BUDGET_EXCEEDED`, `LOOP_DETECTED`, `MAX_STEPS_EXCEEDED`, `KILL_SWITCH_ACTIVE` |
| `ASI09`  | Human-Agent Trust Exploitation | `C2paProvenanceService` Art. 50 disclosure, `InlineCitationVerifier`, raw-argument `APPROVAL_REQUIRED` tickets         | `APPROVAL_REQUIRED`                                                            |
| `ASI10`  | Rogue Agents                   | Out-of-band `DeterministicPolicyEngine`, `SemanticDriftClassifier`, `WormAuditLedger`, `GlobalKillSwitch`              | `KILL_SWITCH_ACTIVE`, `POLICY_DENIED`                                          |

_Source: `SPEC-AGP-001` Section 5.1 and `packages/agents/src/`._

## 4. Regulatory Compliance (EU AI Act, C2PA, ZDR, and Kill-Switch)

Enforce EU AI Act Articles 12, 14, 15, and 50 natively from Day 1 without external compliance wrappers.

- **Risk classification (`ComplianceRegistry`):** `registerAgentCompliance(manifest)` requires a non-empty `owner`, rejects `"prohibited"` practices with `COMPLIANCE_VIOLATION`, and mandates `auditRetentionDays >= 180` for `"high-risk"` systems.
- **Article 50 disclosure and C2PA provenance (`C2paProvenanceService`):** `createDisclosureNotice(agentName)` generates external AI-interaction notices, and `signArtifact(...)` produces HMAC-signed SHA-256 `C2paCredential` records verifiable via `verifyCredential(credential, content)`.
- **Article 12 tamper-evident audit ledger (`WormAuditLedger`):** Append-only SHA-256 hash-chained records with optional HMAC signatures, enforcing `MIN_HIGH_RISK_RETENTION_DAYS = 180` and supporting `HIGH_ASSURANCE_RETENTION_DAYS = 730`. Any mutation, deletion, or reordering causes `verifyIntegrity()` to return `false`.
- **Residency and ZDR (`DataResidencyGuard`):** `validateEndpoint(endpoint, policy)` enforces `allowedRegions`, `zdrProvidersOnly`, and `cmekKeyId` support, returning `DATA_RESIDENCY_VIOLATION`, `ZDR_VIOLATION`, or `COMPLIANCE_VIOLATION`.
- **Global hierarchical kill-switch (`GlobalKillSwitch`):** `trigger({ scope, targetId, reason, triggeredBy })` halts active runs, agent versions, MCP servers, or entire tenant workspaces immediately via pub/sub abort propagation (`<= 5 s` SLA; sub-millisecond in-process).

## 5. Multi-Tenancy, FinOps, High Availability, and CLI (`@voloux/agents/operations`, `@voloux/agents/cli`)

Enterprise deployments operate across multi-tenant boundaries with strict cost attribution, cross-region failover targets, and GitOps CLI tooling.

### Tenant Isolation Tiers and FinOps Chargeback

Configure per-tenant storage and compute isolation with `TenantIsolationManager`, and track granular spend across inference tokens, embeddings, microVM seconds, WebRTC minutes, and external API calls with `FinOpsLedger`.

```ts
import { FinOpsLedger, HaReplicationCoordinator, TenantIsolationManager } from "@voloux/agents";

const tenancy = new TenantIsolationManager();
tenancy.configureTenant({
  tenantId: "tenant-bank",
  tier: "air-gapped-sovereign",
  vpcEndpointId: "vpce-091234",
  cmekKeyId: "kms-prod-bank-key",
});

const finops = new FinOpsLedger({
  onAlert: (alert) => {
    console.warn(
      `Budget ${alert.thresholdPercent}% alert for ${alert.tenantId}:${alert.costCenter}`,
    );
  },
});
finops.setBudgetQuota("tenant-bank", "cc-4410-sre", 100);
finops.recordUsage({
  tenantId: "tenant-bank",
  costCenter: "cc-4410-sre",
  workspaceId: "ws-prod",
  agentId: "incident-commander",
  runId: "run-500",
  resourceType: "microvm_compute_sec",
  quantity: 120,
  costUsd: 0.42,
});
const billingCsv = finops.exportBillingFeed("csv");
```

### Multi-AZ High Availability and Cross-Region Failover

`HaReplicationCoordinator` validates at least three availability zones (`MIN_AVAILABILITY_ZONES = 3`) and distinct primary and secondary regions. Call `replicateState(checkpointStore, auditLedger)` continuously and run `executeRegionFailoverDrill(auditLedger)` quarterly to verify `rpoSeconds <= 60`, `rtoSeconds <= 900`, checkpoint restoration, and WORM integrity.

### `voloux-agents` CLI Reference

Run `voloux-agents` locally or inside CI/CD promotion pipelines via `npx voloux-agents` or `node packages/agents/bin/voloux-agents.mjs`.

| Command                                   | Arguments                                                                            | Exit Code `0` Condition                                            | Non-Zero Exit Codes                                       |
| :---------------------------------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------- | :-------------------------------------------------------- |
| `voloux-agents help`                      | None                                                                                 | Prints command usage                                               | —                                                         |
| `voloux-agents lint <specPath> [env]`     | Path to YAML/JSON `AgentSpec`; optional `dev`, `staging`, or `prod` (default `prod`) | Manifest parses and passes `AgentSpecValidator`                    | `1` on validation or read failure; `2` on missing path    |
| `voloux-agents schema`                    | None                                                                                 | Prints `AgentSpec` JSON Schema Draft 2020-12                       | —                                                         |
| `voloux-agents skill inspect <skillDir>`  | Directory containing `SKILL.md`                                                      | Parses YAML frontmatter, computes token count and SHA-256 digest   | `1` on invalid skill or read failure; `2` on missing path |
| `voloux-agents verify`                    | None                                                                                 | Runs all nine Section 6 verification suites and prints JSON report | `1` if any quantitative gate fails                        |
| `voloux-agents audit boundaries [srcDir]` | Optional source directory (default `src`)                                            | Zero inter-plane, zero-Node-in-contracts, or vendor SDK violations | `1` if any boundary violation exists                      |

_Source: `packages/agents/src/cli/cli-commands/agents_cli_runner.ts` and `packages/agents/bin/voloux-agents.mjs`._
