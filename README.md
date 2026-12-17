# Voloux

Voloux is a multi-package TypeScript platform monorepo built with pnpm workspaces and Turborepo. It delivers four zero-bloat publishable platform packages (`@voloux/ui`, `@voloux/server`, `@voloux/agents`, and `@voloux/quality`), two interactive engineering workbenches (`@voloux/storybook` and `@voloux/ui-builder`), shared internal test utilities, and formal specifications under `docs/`.

```mermaid
flowchart LR
  APPS["apps/* (@voloux/storybook, @voloux/ui-builder)"] --> UI["packages/ui (@voloux/ui)"]
  UI --> QLT["packages/quality (@voloux/quality)"]
  SRV["packages/server (@voloux/server)"] --> QLT
  AGT["packages/agents (@voloux/agents)"] --> QLT
  INT["internal/* (@voloux/test-utils, @voloux/rn-types)"] --> QLT
```

## Workspace Map

The repository separates public deliverables, private applications, internal engineering utilities, and documentation into four top-level directories plus maintenance scripts.

| Path                  | Package Name                                        | Visibility | Role                                                                                                                                                                           |
| --------------------- | --------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/ui`         | [`@voloux/ui`](./packages/ui/README.md)             | Public     | Configuration-driven React Web, React Native, and Electron desktop UI library with 126 components, 16 presets, OKLCH tokens, spring motion, and 2,078 embedded Bootstrap Icons |
| `packages/server`     | [`@voloux/server`](./packages/server/README.md)     | Public     | Provider-agnostic six-layer TypeScript backend microservice platform with post-quantum cryptography, declarative infrastructure topology, and typed RPC client generation      |
| `packages/agents`     | [`@voloux/agents`](./packages/agents/README.md)     | Public     | Enterprise provider-agnostic eight-plane AI agent platform implementing `SPEC-AGP-001` with MCP `2026-07-28`, A2A `v1.0`, AG-UI, Agent Skills, OTel GenAI, and OWASP/EU AI Act |
| `packages/quality`    | [`@voloux/quality`](./packages/quality/README.md)   | Public     | Publishable TypeScript quality suite with Oxlint, `oxlint-tsgolint`, Oxfmt, seven TypeScript compiler presets, tiered lint presets, and the `voloux-quality` CLI               |
| `apps/storybook`      | [`@voloux/storybook`](./apps/storybook/README.md)   | Private    | Interactive Storybook 11 workbench, Voloux Uniform portal, and coverage test suite for `@voloux/ui`                                                                            |
| `apps/ui-builder`     | [`@voloux/ui-builder`](./apps/ui-builder/README.md) | Private    | Interactive Next.js 16 theme configuration studio and live preview workbench for `@voloux/ui`                                                                                  |
| `internal/test-utils` | `@voloux/test-utils`                                | Private    | Shared `happy-dom`, Electron renderer, and React 19 test harness utilities                                                                                                     |
| `internal/rn-types`   | `@voloux/rn-types`                                  | Private    | Type declarations for React Native and optional peer dependencies during workspace typechecking                                                                                |
| `docs/`               | [Documentation Hub](./docs/README.md)               | Docs       | Platform architecture specification and package-scoped guides, schemas, API references, and conformance runbooks                                                               |
| `scripts/`            | —                                                   | Scripts    | Repository maintenance scripts, including `sync_bootstrap_icons.mjs` for regenerating embedded icon paths                                                                      |

_Source: `pnpm-workspace.yaml` and workspace `package.json` manifests._

## Prerequisites and Root Commands

Voloux pins its toolchain to Node.js `>=22.0.0`, pnpm `12.29.0`, Turborepo 2, and TypeScript `7.0.2`. Production `@voloux/server` deployments target Node.js `>=24.7.0` with OpenSSL 3.5 LTS for native post-quantum cryptography. Install dependencies with `pnpm install` before running workspace tasks.

| Root Script             | Underlying Command                                    | Purpose                                                                 |
| ----------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| `pnpm build`            | `turbo run build`                                     | Builds all workspace packages in topological dependency order           |
| `pnpm check-types`      | `turbo run check-types`                               | Runs TypeScript typechecking across builds, CLIs, and test suites       |
| `pnpm check-quality`    | `voloux-quality check .`                              | Runs formatting and type-aware lint checks across the entire monorepo   |
| `pnpm fix-quality`      | `voloux-quality fix .`                                | Applies auto-fixes for formatting and fixable lint diagnostics          |
| `pnpm format`           | `voloux-quality format --write .`                     | Formats repository files with Oxfmt                                     |
| `pnpm format:check`     | `voloux-quality format --check .`                     | Verifies formatting without modifying files                             |
| `pnpm lint`             | `voloux-quality lint`                                 | Runs type-aware Oxlint rules across workspace files                     |
| `pnpm test`             | `turbo run test`                                      | Executes `node:test` suites across all packages and apps                |
| `pnpm storybook`        | `pnpm --filter @voloux/storybook run storybook`       | Starts the Storybook development server on port `6006`                  |
| `pnpm build-storybook`  | `pnpm --filter @voloux/storybook run build-storybook` | Builds the static Storybook bundle to `apps/storybook/storybook-static` |
| `pnpm ui-builder`       | `pnpm --filter @voloux/ui-builder run dev`            | Starts the Next.js UI Builder development server on port `3000`         |
| `pnpm build-ui-builder` | `pnpm --filter @voloux/ui-builder run build`          | Builds the Next.js UI Builder workbench in `apps/ui-builder`            |

_Source: root `package.json` and `turbo.json`._

Target a single package or application during local development with `pnpm --filter`:

```bash
pnpm --filter @voloux/ui run build
pnpm --filter @voloux/ui run check-types
pnpm --filter @voloux/ui run test
```

## Shared Engineering Standards

Every workspace package inherits strict MVC architecture, naming, type-safety, and formatting rules from `@voloux/quality` using the `voloux` preset with zero-warning enforcement. External repositories can also import `@voloux/quality` with the `recommended`, `strict`, or `voloux` preset.

- **Single declaration per file:** Every non-barrel source file declares at most one top-level function, class, component, interface, type alias, or constant.
- **Case-distinct filenames with export parity:** React components use `PascalCase` (`Button.tsx`), non-component modules use `snake_case` matching their exported symbol, and source directories use `kebab-case`.
- **Strict unidirectional MVC grouping:** Modules separate state (`models/`), behavior (`controllers/`), rendering (`components/` or `views/`), and contracts (`types/`, `constants/`, `styles/`, `hooks/`, `context/`) under enforced import boundaries.
- **Zero-dependency cross-platform runtime:** `@voloux/ui`, `@voloux/server`, and `@voloux/agents` bundle zero third-party runtime dependencies, targeting Web, React Native, Electron, and Node.js through explicit package export conditions.
- **Hardened supply chain and CI:** `pnpm-workspace.yaml` enforces a 24-hour release cooldown (`minimumReleaseAge: 1440`), blocked exotic subdependencies, and strict build allowlisting, while `.github/workflows/ci-publish.yml` verifies every build before automated npm publication.

## Documentation, Governance, and License

- **Documentation hub:** [docs/README.md](./docs/README.md) and [Platform Architecture Specification](./docs/architecture.md)
- **UI library:** [docs/ui/README.md](./docs/ui/README.md) and [packages/ui/README.md](./packages/ui/README.md)
- **Server platform:** [docs/server/README.md](./docs/server/README.md) and [packages/server/README.md](./packages/server/README.md)
- **Agent platform:** [docs/agents/README.md](./docs/agents/README.md) and [packages/agents/README.md](./packages/agents/README.md)
- **Quality suite:** [docs/quality/README.md](./docs/quality/README.md) and [packages/quality/README.md](./packages/quality/README.md)
- **Workbenches:** [apps/storybook/README.md](./apps/storybook/README.md) and [apps/ui-builder/README.md](./apps/ui-builder/README.md)
- **Governance:** [Engineering and Contribution Runbook](./CONTRIBUTING.md) and [Security Policy](./SECURITY.md)
- **License:** MIT ([LICENSE](./LICENSE))
