# Voloux Documentation Hub

Voloux is a multi-package TypeScript platform monorepo spanning cross-platform UI engineering, provider-agnostic backend microservices, enterprise AI agent orchestration, and automated code quality governance. This hub indexes every repository specification, package guide, API reference, and engineering runbook.

## Repository-Wide Specifications and Governance

Start with these repository-level documents for platform topology, security posture, contribution workflows, and interactive workbenches.

| Document                                                   | Type          | Scope                                                                                                          |
| ---------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| [Repository Overview](../README.md)                        | Guide         | Workspace map, toolchain prerequisites, root commands, and shared engineering standards                        |
| [Platform Architecture Specification](./architecture.md)   | Specification | Monorepo dependency graph, conditional exports, zero-dependency invariants, Turborepo DAG, and CI/CD pipeline  |
| [Engineering and Contribution Runbook](../CONTRIBUTING.md) | Runbook       | Local bootstrap, `@voloux/quality` MVC rules, package and component scaffolding, pre-PR gates, and npm release |
| [Security Policy and Disclosure Protocol](../SECURITY.md)  | Specification | Supported release versions, private disclosure workflow, supply-chain hardening, and package security controls |
| [Storybook Workbench](../apps/storybook/README.md)         | Guide         | Interactive Storybook 11 workbench, Voloux Uniform light theme, six overview MDX guides, and coverage tests    |
| [UI Builder Workbench](../apps/ui-builder/README.md)       | Guide         | Interactive Next.js 16 theme configuration studio, seven live preview sections, and JSON/contrast audit panel  |

_Source: root workspace manifests, `docs/`, and `apps/` directories._

## Platform Documentation Matrix

Each publishable package maintains a concise npm-facing `packages/<name>/README.md` alongside a deep package-scoped documentation suite under `docs/<name>/`.

| Package           | Document                                                                               | Type          | Scope                                                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui`      | [Package Overview](../packages/ui/README.md)                                           | Guide         | npm quick start, installation, 32 subpath exports, and `voloux-ui` CLI summary                                                         |
| `@voloux/ui`      | [UI Documentation Index](./ui/README.md)                                               | Guide         | Task routing matrix, subpath export inventory, and Web, React Native, and Electron quick starts                                        |
| `@voloux/ui`      | [Configuration Reference](./ui/configuration-reference.md)                             | Specification | Normative `voloux.config.json` v1.0 schema, precedence rules, 15 root keys, `ConfigController`, and `TokenCompilerController`          |
| `@voloux/ui`      | [Presets and Recipes](./ui/presets-and-recipes.md)                                     | Guide         | Complete 16-preset specification matrix and 11 validated `voloux.config.json` configuration recipes                                    |
| `@voloux/ui`      | [Usage and Patterns](./ui/usage-and-patterns.md)                                       | Guide         | 12-domain component directory (126 components), 2,078 icons, interaction hooks, CLI, i18n, testing harnesses, and platform integration |
| `@voloux/server`  | [Package Overview](../packages/server/README.md)                                       | Guide         | npm quick start, six-layer architectural topology, and `voloux-server` CLI summary                                                     |
| `@voloux/server`  | [Server API Usage Guide](./server/README.md)                                           | Guide         | Task routing matrix, 22 subpath exports, architectural flowchart, and five-minute quick start                                          |
| `@voloux/server`  | [Server API Reference](./server/api-reference.md)                                      | API Reference | Exhaustive signatures, options, defaults, and contracts across substrates and Layers 1–6                                               |
| `@voloux/server`  | [Configuration and Operations](./server/configuration-and-operations.md)               | Specification | Six-tier config, zero-hardcoding cloud bootstrap, post-quantum cryptography, preflight, graceful shutdown, and CLI                     |
| `@voloux/server`  | [Infrastructure and RPC Clients](./server/infrastructure-and-rpc.md)                   | Specification | Ten cloud-agnostic resource primitives, provisioner drivers, zero-Node RPC compiler, and east-west transport                           |
| `@voloux/server`  | [Patterns, Testing, and Conformance](./server/patterns-and-testing.md)                 | Guide         | Multi-tenant walkthrough, eight cookbook recipes, `createTestRuntime`, six conformance suites, and troubleshooting                     |
| `@voloux/agents`  | [Package Overview](../packages/agents/README.md)                                       | Guide         | npm quick start, eight-plane topology, and `voloux-agents` CLI summary                                                                 |
| `@voloux/agents`  | [Agents API Usage Guide](./agents/README.md)                                           | Guide         | Task routing matrix, eight-plane topology, open protocol boundaries, 13 subpath exports, and quick start                               |
| `@voloux/agents`  | [Agents API Reference](./agents/api-reference.md)                                      | API Reference | Exhaustive signatures, Section 4.2 interfaces, and all 23 `AgentErrorCode` entries across 12 modules                                   |
| `@voloux/agents`  | [Protocols, Capabilities, and Memory](./agents/protocols-capabilities-and-memory.md)   | Specification | Model Gateway failover, AG-UI, WebRTC voice, four-tier bitemporal memory, hybrid RAG, MCP 2026-07-28, Skills, and sandboxes            |
| `@voloux/agents`  | [Security, Governance, and Operations](./agents/security-governance-and-operations.md) | Specification | Five-level monotonic config, NHI, `PolicyEngine`, OWASP ASI01–ASI10, EU AI Act, tenancy, FinOps, HA/DR, and CLI                        |
| `@voloux/agents`  | [Patterns, Testing, and Conformance](./agents/patterns-testing-and-conformance.md)     | Guide         | Six-archetype recipes, OpenTelemetry GenAI, Weaver validation, trajectory evals, governed self-improvement, replay, and runbook        |
| `@voloux/quality` | [Package Overview](../packages/quality/README.md)                                      | Guide         | npm quick start for external repositories, three lint presets, seven runtime targets, and `voloux-quality` CLI                         |
| `@voloux/quality` | [Quality Suite Guide](./quality/README.md)                                             | Guide         | Toolchain overview, architecture customization, mixed-preset monorepo configs, formatting defaults, and CLI usage                      |
| `@voloux/quality` | [Quality API and Rules Reference](./quality/api-and-rules-reference.md)                | API Reference | Formal API contracts, seven `voloux/*` custom AST rule specifications, seven `tsconfig` compiler flag matrices, and CLI exit codes     |

_Source: `packages/*/package.json` manifests and `docs/` directory layout._

## Audience Routing

Select your primary engineering workflow to jump directly to the governing entry point.

| Engineering Role                   | Primary Entry Point                                      | Related Reference                                                       |
| ---------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| UI and Design Systems Engineers    | [UI Documentation Index](./ui/README.md)                 | [Configuration Reference](./ui/configuration-reference.md)              |
| Backend and Platform Engineers     | [Server API Usage Guide](./server/README.md)             | [Server API Reference](./server/api-reference.md)                       |
| AI Agent and Orchestration Teams   | [Agents API Usage Guide](./agents/README.md)             | [Agents API Reference](./agents/api-reference.md)                       |
| Toolchain and Quality Maintainers  | [Quality Suite Guide](./quality/README.md)               | [Quality API and Rules Reference](./quality/api-and-rules-reference.md) |
| Monorepo Contributors and Auditors | [Platform Architecture Specification](./architecture.md) | [Engineering and Contribution Runbook](../CONTRIBUTING.md)              |

_Source: Voloux documentation taxonomy across `docs/`._

## Documentation Standards and Verification

Every document in this repository enforces four baseline quality invariants:

- **Canonical source citations:** Data tables cite tracked TypeScript source files under `packages/*/src/` or workspace manifests rather than gitignored build output under `dist/`.
- **Compile-verified examples:** Code blocks match the live exported props, static MVC controllers, and subpath maps defined in each package.
- **Deterministic formatting:** All Markdown files format cleanly under `pnpm format` and pass `pnpm check-quality` with zero warnings.
- **Single source of truth:** Each operational procedure or architectural invariant lives once in its canonical specification or runbook, linked from overviews without duplication.
