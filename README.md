# Voloux

Voloux is a multi-package platform monorepo built with pnpm workspaces and Turborepo. It hosts publishable platform packages under `packages/`, shared internal tooling under `internal/`, interactive applications under `apps/`, and package-scoped documentation under `docs/`.

## Workspace Map

The repository separates public deliverables, internal engineering infrastructure, and documentation into four top-level directories plus maintenance scripts.

| Path                  | Package Name         | Visibility | Role                                                                                                                                                                              |
| --------------------- | -------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/ui`         | `@voloux/ui`         | Public     | Configuration-driven React Web, React Native, and Electron desktop UI library with 126 components, 16 presets, OKLCH tokens, spring motion, and 2,078 embedded Bootstrap Icons    |
| `packages/server`     | `@voloux/server`     | Public     | Provider-agnostic six-layer TypeScript backend microservice platform with post-quantum cryptography, declarative infrastructure topology, and typed RPC client generation         |
| `packages/agents`     | `@voloux/agents`     | Public     | Enterprise provider-agnostic eight-plane AI agent platform implementing SPEC-AGP-001 with MCP 2026-07-28, A2A v1.0, AG-UI, Agent Skills, OTel GenAI, and OWASP/EU AI Act controls |
| `apps/storybook`      | `@voloux/storybook`  | Private    | Interactive Storybook 11 workbench and coverage test suite for `@voloux/ui`                                                                                                       |
| `apps/ui-builder`     | `@voloux/ui-builder` | Private    | Interactive Next.js theme and component workbench for `@voloux/ui`                                                                                                                |
| `internal/style`      | `@voloux/style`      | Private    | Shared Oxlint, `oxlint-tsgolint`, Oxfmt, TypeScript configs, and custom MVC architecture rules (`voloux-style` CLI)                                                               |
| `internal/test-utils` | `@voloux/test-utils` | Private    | Shared `happy-dom`, Electron renderer, and React 19 test harness utilities                                                                                                        |
| `internal/rn-types`   | `@voloux/rn-types`   | Private    | Type declarations for React Native and optional peer dependencies during workspace typechecking                                                                                   |
| `docs/ui/`            | —                    | Docs       | Package-scoped guides, configuration schema reference, presets catalog, and usage patterns for `@voloux/ui`                                                                       |
| `docs/server/`        | —                    | Docs       | Package-scoped architecture, API reference, configuration, infrastructure, and testing guides for `@voloux/server`                                                                |
| `docs/agents/`        | —                    | Docs       | Package-scoped eight-plane architecture guide, subpath inventory, protocol contracts, and verification runbook for `@voloux/agents`                                               |
| `scripts/`            | —                    | Scripts    | Repository maintenance scripts, including `sync_bootstrap_icons.mjs` for regenerating embedded icon paths                                                                         |

_Source: `pnpm-workspace.yaml` and workspace `package.json` manifests._

## Prerequisites and Root Commands

Voloux pins its toolchain to Node.js `>=22.0.0`, pnpm `12.29.0`, Turborepo `2`, and TypeScript `7.0.2`. Install dependencies with `pnpm install` before running workspace tasks.

| Root Script             | Underlying Command                                    | Purpose                                                                 |
| ----------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------- |
| `pnpm build`            | `turbo run build`                                     | Builds all workspace packages in topological dependency order           |
| `pnpm check-types`      | `turbo run check-types`                               | Runs TypeScript typechecking across builds, CLIs, and test suites       |
| `pnpm check-style`      | `voloux-style check .`                                | Runs formatting and type-aware lint checks across the entire monorepo   |
| `pnpm fix-style`        | `voloux-style fix .`                                  | Applies auto-fixes for formatting and fixable lint diagnostics          |
| `pnpm format`           | `voloux-style format --write .`                       | Formats repository files with Oxfmt                                     |
| `pnpm format:check`     | `voloux-style format --check .`                       | Verifies formatting without modifying files                             |
| `pnpm lint`             | `voloux-style lint`                                   | Runs type-aware Oxlint rules across workspace files                     |
| `pnpm test`             | `turbo run test`                                      | Executes `node:test` suites across all packages and apps                |
| `pnpm storybook`        | `pnpm --filter @voloux/storybook run storybook`       | Starts the Storybook development server on port `6006`                  |
| `pnpm build-storybook`  | `pnpm --filter @voloux/storybook run build-storybook` | Builds the static Storybook bundle to `apps/storybook/storybook-static` |
| `pnpm build-ui-builder` | `pnpm --filter @voloux/ui-builder run build`          | Builds the Next.js UI Builder workbench in `apps/ui-builder`            |

_Source: root `package.json` and `turbo.json`._

Target a single package or app during local development with `pnpm --filter`:

```bash
pnpm --filter @voloux/ui run build
pnpm --filter @voloux/ui run check-types
pnpm --filter @voloux/ui run test
```

## Shared Engineering Standards (`@voloux/style`)

Every workspace package inherits strict MVC architecture, naming, type-safety, and formatting rules from `@voloux/style`. The style gate enforces zero warnings.

- **Single declaration per file:** Every source file declares at most one top-level function, class, component, interface, type alias, or constant, except barrel files (`index.ts`, `index.web.ts`, `index.native.ts`, `index.electron.ts`).
- **Case-distinct filenames with export parity:** React component files use `PascalCase` matching the component name (for example, `Button.tsx` or `MotionView.electron.tsx`), non-component TypeScript and JavaScript files use `snake_case` matching their exported symbol, and module folders use `kebab-case`.
- **Strict MVC module grouping:** Modules organize code into consistent subfolders (`models/`, `controllers/`, `components/` for UI views or `views/` for non-UI renderers, `types/`, `styles/`, `utils/`, `constants/`, `context/`, `hooks/`, `tests/`) with shared base classes (`BaseModel`, `BaseController`, `BaseView`, `BaseStyleResolver`) and enforced unidirectional MVC boundaries.
- **Cross-platform desktop, web, and mobile compatibility:** Every `@voloux/ui` component and platform primitive supports Web, React Native, and Electron desktop renderers through dedicated `*.web.*`, `*.native.*`, and `*.electron.*` implementations and typed preload adapters.
- **Strict TypeScript and ESM hygiene:** Source files ban TypeScript `enum` declarations, enforce `exactOptionalPropertyTypes`, require explicit `.js` extensions on relative ESM imports, and pass type-aware `oxlint-tsgolint` checks plus Oxfmt formatting.

## Adding a New Platform Package

Because `pnpm-workspace.yaml` automatically discovers `packages/*`, scaffolding a new publishable Voloux package requires six concrete items:

1. Create `packages/<name>/package.json` with `"name": "@voloux/<name>"`, `"type": "module"`, explicit `"exports"`, and `"build"`, `"check-types"`, and `"test"` scripts so Turborepo orchestrates it automatically.
2. Add `packages/<name>/tsconfig.json` extending the appropriate preset from `@voloux/style/tsconfig/*` (such as `base.json`, `node.json`, `web-react.json`, `electron-react.json`, or `universal-react.json`).
3. Add `packages/<name>/oxlint.config.ts` using `LintConfigController.create({ target, root: false, strictArchitecture: true })` from `@voloux/style/oxlint`.
4. Organize runtime source files under `packages/<name>/src/` following `@voloux/style` single-declaration, naming, folder-cohesion, and MVC rules, and add `node:test` suites under `packages/<name>/tests/`.
5. Add package-scoped documentation under `docs/<name>/README.md` alongside a concise npm-facing `packages/<name>/README.md`.
6. Run `pnpm install`, `pnpm build`, `pnpm check-types`, `pnpm check-style`, and `pnpm test` from the repository root to verify full workspace integration.

## Documentation and License

- **UI library documentation:** [docs/ui/README.md](./docs/ui/README.md)
- **npm package README for `@voloux/ui`:** [packages/ui/README.md](./packages/ui/README.md)
- **License:** MIT ([LICENSE](./LICENSE))
