# `@voloux/agents`

`@voloux/agents` implements the Enterprise Provider-Agnostic AI Agent Platform Specification (`SPEC-AGP-001 v1.0.0`) for Node.js with zero external runtime dependencies. Engineering teams author portable `AgentSpec` YAML manifests, modular `SKILL.md` bundles, and typed custom tools. The runtime executes multi-provider inference failover, durable checkpointing, hybrid RAG with pre-context ACLs, MCP 2026-07-28 federation, isolated microVM sandboxes, OWASP Agentic Top 10 defenses, and OpenTelemetry GenAI observability.

## Prerequisites

Verify these runtime and compiler requirements before adding `@voloux/agents` to a service package.

- **Node.js runtime:** Use Node.js `>=22.0.0` with native ESM support.
- **TypeScript compiler:** Enable `strict: true`, `exactOptionalPropertyTypes: true`, and `noUncheckedIndexedAccess: true` in `tsconfig.json`.
- **Zero static vendor keys:** Supply production credentials through short-lived workload identity leases via `SecretBroker` and `NhiIdentityService`.

## Documentation Suite

Use the full documentation suite under `docs/agents/` for guided walkthroughs, exact compiled signatures, protocol contracts, governance controls, and cookbook recipes.

| Guide                                                                                           | Topics Covered                                                                                                          |
| :---------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------- |
| [Voloux Documentation Hub](../../docs/README.md)                                                | Repository-wide architecture specification, governance policies, and cross-package guide hub                            |
| [API Usage Guide and Quick Start](../../docs/agents/README.md)                                  | Prerequisites, eight-plane architecture, 13-subpath export map, protocol boundaries, and four-step quick start          |
| [API Reference](../../docs/agents/api-reference.md)                                             | Exhaustive signatures, options, defaults, Section 4.2 interfaces, and all 23 `AgentErrorCode` entries across 12 modules |
| [Protocols, Capabilities, and Memory](../../docs/agents/protocols-capabilities-and-memory.md)   | Model Gateway failover, AG-UI, WebRTC voice, four-tier bitemporal memory, hybrid RAG, MCP 2026-07-28, Skills, sandboxes |
| [Security, Governance, and Operations](../../docs/agents/security-governance-and-operations.md) | Five-level monotonic config, NHI, PolicyEngine, OWASP ASI01–ASI10, EU AI Act, tenancy, FinOps, HA/DR, and CLI reference |
| [Patterns, Testing, and Conformance](../../docs/agents/patterns-testing-and-conformance.md)     | Six-archetype recipes, OpenTelemetry GenAI, Weaver, trajectory evals, governed self-improvement, replay, and runbook    |

_Source: `docs/agents/` documentation directory._

## Minimal Quick Start

Create a local eight-plane platform emulator, register an agent manifest, and run a traced, policy-checked turn with EU AI Act Article 50 disclosure and C2PA provenance marking.

```ts
import { AgentSpecValidator, createLocalAgentPlatform } from "@voloux/agents";

const platform = createLocalAgentPlatform();
const parsed = AgentSpecValidator.parseAndValidate(
  JSON.stringify({
    apiVersion: "agentplatform.io/v1",
    kind: "AgentSpec",
    metadata: {
      name: "incident-triage",
      version: "1.0.0",
      owner: "sre",
      costCenter: "cc-4410",
      compliance: {
        euAiActRiskTier: "limited",
        disclosureRequired: true,
        c2paMarkingEnabled: true,
        dataResidencyRegions: ["us-central1", "us-east4"],
        zdrProvidersOnly: true,
      },
    },
    spec: {
      archetype: "reactive-assistant",
      runtime: { executionPath: "fast-path", maxSteps: 4, maxWallClockSeconds: 30, maxCostUsd: 1 },
      modelPolicy: { capabilityProfile: "reasoning-frontier" },
      instructions: { systemPromptRef: "prompts/triage@sha256:4a91d2f8e3a1" },
      governance: {
        nhiIdentity: "spiffe://corp.local/ns/sre/agent/incident-triage",
        policyBundleRef: "policies/sre@sha256:d810a5123456",
        humanApprovalRequiredFor: ["destructive"],
        piiRedactionMode: "strict",
        auditRetentionDays: 365,
      },
    },
  }),
  { environment: "prod" },
);

if (parsed.ok) {
  const result = await platform.executionEngine.execute({
    manifest: parsed.value,
    callerPrincipal: {
      tenantId: "tenant-prod",
      userId: "oncall-1",
      groups: ["sre"],
      roles: ["operator"],
      scopes: ["read"],
    },
    userPrompt: "Summarize current service health.",
  });
  console.log(result.status, result.output);
}
```

## Eight-Plane Architecture Topology

Each module enforces strict inter-plane import boundaries verified by `packages/agents/oxlint.config.ts` and `PlaneBoundaryAuditor`.

| Folder                     | Plane and Responsibility                                                                                                                  | Runtime Boundary                         |
| :------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------- |
| `src/contracts/`           | Canonical Section 4.1 `AgentSpec` types, Section 4.2 interfaces, Result types, clocks, and YAML parser                                    | Universal ES2024 (zero `node:*` imports) |
| `src/control-plane/`       | Plane 1: Five-level monotonic config inheritance, SHA-256 artifact registry, canary/shadow promotion, and secret broker                   | Control API and GitOps validation        |
| `src/model-gateway/`       | Plane 2: Capability profiles, dated snapshot pinning, circuit-breaking failover, reasoning normalization, and batch queue                 | Provider-agnostic inference gateway      |
| `src/interaction/`         | Plane 3: AG-UI event stream, safe A2UI/Open-JSON-UI/MCP Apps validator, WebRTC SFU/SIP rooms, and voice barge-in                          | Streaming UI and voice transport         |
| `src/execution/`           | Plane 4: Dual-path six-archetype runtime, step checkpoints, idempotency ledger, signed HITL, triggers, and A2A v1.0 bus                   | Orchestration and durable state machine  |
| `src/knowledge-memory/`    | Plane 5: Four-tier bitemporal memory, compaction, poisoning defense, erasure, and hybrid BM25/vector RRF RAG with pre-context ACLs        | Tenant-partitioned state and retrieval   |
| `src/capabilities/`        | Plane 6: Custom ToolBroker, MCP 2026-07-28 Gateway with rug-pull quarantine, progressive `SKILL.md` loader, and microVM/browser sandboxes | Action mediation and compute isolation   |
| `src/security-compliance/` | Plane 7: Managed NHI dual-subject tokens, out-of-band PolicyEngine, DLP/injection guardrails, EU AI Act Art. 12/50, C2PA, and kill-switch | Out-of-band security enforcement         |
| `src/observability-eval/`  | Plane 8: OpenTelemetry GenAI (`gen_ai.*`) tracer, Weaver schema validator, drift classifiers, trajectory evals, and governed improvement  | Telemetry, evaluation, and gated diffs   |
| `src/operations/`          | Tenant isolation tiers, hierarchical FinOps chargeback ledger, multi-AZ/cross-region HA drills, time-travel replay, and local emulator    | Enterprise operations and DevEx          |
| `src/conformance/`         | Nine black-box verification suites validating all Section 6 quantitative acceptance gates                                                 | Release and CI verification              |
| `src/cli/`                 | Programmatic `AgentsCliRunner` and `PlaneBoundaryAuditor` powering the `voloux-agents` CLI                                                | Node.js CLI                              |

_Source: `packages/agents/src/` module layout and `packages/agents/package.json`._

## CLI and Verification Commands

Run workspace verification and the bundled `voloux-agents` CLI from the repository root.

```bash
pnpm --filter @voloux/agents run build
pnpm --filter @voloux/agents run check-types
pnpm exec voloux-quality check packages/agents
pnpm --filter @voloux/agents run test
node packages/agents/bin/voloux-agents.mjs verify
node packages/agents/bin/voloux-agents.mjs audit boundaries packages/agents/src
```

Every command returns exit code `0` when TypeScript types, style rules, plane boundaries, and all nine Section 6 verification gates pass.

## License

MIT. See [LICENSE](../../LICENSE).
