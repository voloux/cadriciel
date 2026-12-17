[Voloux Documentation Hub](./README.md) / Platform Architecture Specification

# Voloux Platform Architecture Specification

Voloux structures its monorepo around strict unidirectional package boundaries, zero-dependency runtime deliverables, conditional cross-platform exports, and deterministic automated verification. This specification defines the normative workspace topology, toolchain invariants, runtime boundaries, and release architecture across all public packages, private applications, and internal utilities.

| Field              | Value                                                               |
| ------------------ | ------------------------------------------------------------------- |
| Document Status    | Production Baseline                                                 |
| Scope              | Monorepo Platform Topology and Build Pipeline                       |
| Toolchain Baseline | Node.js `>=22.0.0`, pnpm `12.29.0`, TypeScript `7.0.2`, Turborepo 2 |
| Normative Standard | RFC 2119 (`MUST`, `MUST NOT`, `SHOULD`, `MAY`)                      |

_Source: root `package.json`, `pnpm-workspace.yaml`, and `turbo.json`._

## 1. System Topology and Dependency Graph

The workspace organizes deliverables into three top-level package roots declared in `pnpm-workspace.yaml`: `packages/*` for public npm libraries, `apps/*` for private interactive workbenches, and `internal/*` for shared engineering harnesses.

```mermaid
flowchart TD
  SB["apps/storybook (@voloux/storybook)"]
  UB["apps/ui-builder (@voloux/ui-builder)"]
  UI["packages/ui (@voloux/ui)"]
  SRV["packages/server (@voloux/server)"]
  AGT["packages/agents (@voloux/agents)"]
  QLT["packages/quality (@voloux/quality)"]
  TU["internal/test-utils (@voloux/test-utils)"]
  RN["internal/rn-types (@voloux/rn-types)"]

  SB --> UI
  UB --> UI
  SB -. dev .-> TU
  UB -. dev .-> TU
  UI -. dev .-> TU
  UI -. dev .-> RN
  UI -. dev .-> QLT
  SRV -. dev .-> QLT
  AGT -. dev .-> QLT
  SB -. dev .-> QLT
  UB -. dev .-> QLT
  TU -. dev .-> QLT
```

Public packages MUST remain mutually independent at runtime so consumers can adopt any single `@voloux/*` package without pulling peer platform stacks.

| Workspace Group | Directory  | Package Names                                    | Allowed Runtime Dependencies                        | Allowed Dev Dependencies                       |
| --------------- | ---------- | ------------------------------------------------ | --------------------------------------------------- | ---------------------------------------------- |
| Public Runtime  | `packages` | `@voloux/ui`, `@voloux/server`, `@voloux/agents` | Zero external runtime packages (optional peers)     | `@voloux/quality`, `@voloux/test-utils`, types |
| Public Tooling  | `packages` | `@voloux/quality`                                | Pinned `oxlint`, `oxlint-tsgolint`, `oxfmt` only    | TypeScript and workspace test runners          |
| Private Apps    | `apps`     | `@voloux/storybook`, `@voloux/ui-builder`        | `@voloux/ui`, React `19.3.1`, app framework runtime | `@voloux/quality`, `@voloux/test-utils`        |
| Internal Utils  | `internal` | `@voloux/test-utils`, `@voloux/rn-types`         | `happy-dom` and React test peers (`test-utils`)     | `@voloux/quality`, TypeScript                  |

_Source: `pnpm-workspace.yaml` and workspace `package.json` manifests._

## 2. Zero-Dependency Runtime Architecture

Every runtime library (`@voloux/ui`, `@voloux/server`, and `@voloux/agents`) ships zero third-party runtime dependencies in its `package.json` `dependencies` map. This invariant eliminates transitive vulnerability exposure, prevents bundler version conflicts, and keeps leaf exports tree-shakeable.

- **`@voloux/ui`:** Declares `react >=19.0.0` as a required peer dependency and marks `react-dom >=19.0.0` and `react-native >=0.76.0` as optional peer dependencies. All 2,078 Bootstrap Icons embed as compact vector path records without runtime icon-font fetches.
- **`@voloux/server`:** Uses standard Node.js built-in modules (`node:*`) exclusively for server layers while keeping universal subpaths free of `node:*` imports. Production deployments target Node.js `>=24.7.0` with OpenSSL 3.5 LTS for native post-quantum cryptography; development supports Node.js `>=22.20.0` when `allowNode22Shim: true` is active.
- **`@voloux/agents`:** Uses standard Node.js built-in modules (`node:*`) across Planes 1 through 8 while keeping `@voloux/agents/contracts` universal ES2024. External providers communicate over open wire protocols (MCP `2026-07-28`, A2A `v1.0`, AG-UI, and OpenTelemetry) rather than bundled vendor SDKs.
- **`@voloux/quality`:** Bundles exactly three pinned native binaries—`oxlint` (`1.97.0`), `oxlint-tsgolint` (`7.0.2009`), and `oxfmt` (`0.82.0`)—with zero additional runtime dependencies.

## 3. Cross-Platform Conditional Export Strategy

All publishable packages declare `"type": "module"` and explicit subpath `exports` maps. Consumers MUST import only declared subpaths; package manifests encapsulate all deep internal paths.

| Package           | Export Count | Binary           | Conditional Export Strategy                                                                                    |
| ----------------- | ------------ | ---------------- | -------------------------------------------------------------------------------------------------------------- |
| `@voloux/ui`      | 32           | `voloux-ui`      | Resolves `"react-native"`, `"electron"`, `"browser"`, and `"default"` across root, motion, surface, primitives |
| `@voloux/server`  | 22           | `voloux-server`  | Separates six universal ES2024 subpaths (zero `node:*`) from 16 Node.js runtime and CLI subpaths               |
| `@voloux/agents`  | 13           | `voloux-agents`  | Separates universal `@voloux/agents/contracts` from 12 Node.js plane, conformance, and CLI subpaths            |
| `@voloux/quality` | 12           | `voloux-quality` | Exposes root, `oxlint`, `oxfmt`, `plugin`, `cli`, and seven `tsconfig/*.json` compiler presets                 |

_Source: `packages/{ui,server,agents,quality}/package.json`._

Cross-platform UI primitives (`*.web.*`, `*.native.*`, and `*.electron.*`) compile into separate JavaScript artifacts selected at bundle time via Node.js and bundler package export conditions. Single-platform consumers incur zero dead code from unused target renderers.

## 4. Build Orchestration and Verification Pipeline

Turborepo `2` coordinates builds, typechecking, and test execution across the workspace DAG declared in `turbo.json`.

| Turborepo Task | Topological Dependency | Cached Outputs                           | Verification Scope                                          |
| -------------- | ---------------------- | ---------------------------------------- | ----------------------------------------------------------- |
| `build`        | `["^build"]`           | `dist/**`, `.next/**`, `!.next/cache/**` | Compiles TypeScript outputs and Next.js application bundles |
| `check-types`  | `["^build"]`           | None                                     | Runs `tsc --noEmit` across library, CLI, and test tsconfigs |
| `test`         | `["build"]`            | None                                     | Executes native `node:test` suites across packages and apps |

_Source: `turbo.json` and workspace `package.json` scripts._

Four static enforcement mechanisms guard architectural integrity across every pull request:

1. **Compiler strictness:** Every workspace package extends a preset from `@voloux/quality/tsconfig/*` targeting TypeScript `7.0.2` (`typescript-go`), enforcing `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes`.
2. **Type-aware linting and MVC rules:** Every workspace package inherits the `voloux` preset from `@voloux/quality/oxlint` with zero-warning enforcement (`denyWarnings`). Seven custom AST rules block TypeScript `enum` declarations, enforce single-declaration files, validate filename-to-export parity, and enforce unidirectional MVC imports.
3. **Domain boundary auditors:** `@voloux/server` runs `ArchitectureBoundaryAuditor` (`voloux-server audit boundaries`) to enforce downward Layer 1–6 imports, while `@voloux/agents` runs `PlaneBoundaryAuditor` (`voloux-agents audit boundaries`) to enforce acyclic eight-plane dependencies.
4. **Canonical formatting:** `oxfmt` (`voloux-quality format --check .`) enforces deterministic formatting across TypeScript, JSON, and Markdown files.

## 5. Supply-Chain Security and Continuous Release Pipeline

Workspace dependency resolution enforces strict supply-chain guardrails inside `pnpm-workspace.yaml`:

- **`minimumReleaseAge: 1440`:** Blocks installation of newly published external npm package versions younger than 24 hours.
- **`blockExoticSubdeps: true`:** Rejects non-registry git, tarball, and HTTP transitive subdependencies.
- **`strictDepBuilds: true` and `allowBuilds: { esbuild: true }`:** Disables arbitrary dependency lifecycle install scripts except the explicitly allowlisted `esbuild` binary.
- **`trustPolicy: no-downgrade` and `engineStrict: true`:** Prevents dependency provenance downgrades and enforces the pinned Node.js `>=22.0.0` engine floor.

Continuous integration and npm publishing run through `.github/workflows/ci-publish.yml` under least-privilege `contents: read` permissions:

1. **`verify` job (all pushes and pull requests to `main`):** Installs dependencies with `--frozen-lockfile`, runs `pnpm build`, `pnpm check-types`, `pnpm check-quality`, `pnpm test`, and executes `pnpm -r --filter './packages/*' publish --dry-run --no-git-checks --access public`.
2. **`publish` job (pushes to `main` and manual `workflow_dispatch`):** Waits for `verify`, rebuilds `./packages/*`, and writes an ephemeral `umask 077` `.npmrc` auth file populated from `secrets.NPM_TOKEN` (cleaned on exit via `trap`). It publishes bumped package versions to `https://registry.npmjs.org` under the requested dist-tag (default `latest`) and writes published versions to `GITHUB_STEP_SUMMARY`.
