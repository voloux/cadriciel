# Contributing to Voloux

Follow this runbook to bootstrap the workspace, satisfy automated `@voloux/quality` architecture rules, run pre-pull-request verification gates, and publish releases.

## Prerequisites

Confirm your local environment satisfies the pinned toolchain requirements before installing dependencies:

- **Node.js:** Install Node.js `>=22.0.0`. Install Node.js `>=24.7.0` with OpenSSL 3.5 LTS when testing native post-quantum cryptography paths in `@voloux/server`.
- **Package manager:** Enable pnpm `12.29.0` via Corepack (`corepack enable`).
- **Compiler and build graph:** Dependencies resolve TypeScript `7.0.2` and Turborepo 2 automatically from `pnpm-lock.yaml`.

## Local Workspace Bootstrap

1. Install all workspace dependencies using the locked dependency graph.

   ```bash
   pnpm install --frozen-lockfile
   ```

2. Build all packages in topological order so downstream apps and test suites resolve compiled declarations.

   ```bash
   pnpm build
   ```

3. Run the full verification suite to confirm a clean baseline before editing code.

   ```bash
   pnpm check-types && pnpm check-quality && pnpm test
   ```

   All three commands exit with status `0` and zero warnings on a healthy checkout.

## Daily Development Workflows

Scope commands to a single package or workbench with `pnpm --filter` during iterative development:

```bash
pnpm --filter @voloux/ui run build
pnpm --filter @voloux/ui run check-types
pnpm --filter @voloux/ui run test
pnpm storybook
pnpm ui-builder
```

Apply automated lint fixes and canonical Oxfmt formatting at any time:

```bash
pnpm fix-quality
```

## Mandatory Architecture and Code Standards

Every workspace package enforces the `@voloux/quality` `voloux` preset with zero-warning tolerance (`denyWarnings`). Review [Quality API and Rules Reference](./docs/quality/api-and-rules-reference.md) for exact rule mechanics.

- **Single declaration per file:** Declare at most one top-level function, class, component, interface, type alias, or constant per non-barrel code file.
- **Filename-to-export parity:** Use `PascalCase` for React component and story files (`Button.tsx`), `snake_case` for non-component files (`config_controller.ts`), and `kebab-case` for source directories.
- **Unidirectional MVC layers:** Place state in `models/`, behavior in `controllers/`, renderers in `components/` or `views/`, and shared contracts in `types/`, `constants/`, `styles/`, `hooks/`, or `context/`.
- **Strict ESM and TypeScript hygiene:** Ban `enum` declarations (`erasableSyntaxOnly`), append `.js` extensions on relative ESM imports, and satisfy `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
- **Zero third-party runtime dependencies:** Keep `dependencies` empty in `@voloux/ui`, `@voloux/server`, and `@voloux/agents`.

## Adding a New Publishable Package

Because `pnpm-workspace.yaml` automatically discovers `packages/*`, complete these six steps to add a new public `@voloux/<name>` package:

1. Create `packages/<name>/package.json` with `"name": "@voloux/<name>"`, `"type": "module"`, explicit `"exports"`, and `"build"`, `"check-types"`, and `"test"` scripts.
2. Add `packages/<name>/tsconfig.json` extending the matching preset from `@voloux/quality/tsconfig/*` (`base.json`, `node.json`, `web-react.json`, `electron-react.json`, or `universal-react.json`).
3. Add `packages/<name>/oxlint.config.ts` exporting `LintConfigController.create({ target, root: false, preset: "voloux" })` from `@voloux/quality/oxlint`.
4. Implement source modules under `packages/<name>/src/` complying with all `voloux/*` rules and add `node:test` suites under `packages/<name>/tests/`.
5. Author a concise npm-facing `packages/<name>/README.md`, add package-scoped guides under `docs/<name>/`, and register the package in [README.md](./README.md) and [docs/README.md](./docs/README.md).
6. Run `pnpm install`, `pnpm build`, `pnpm check-types`, `pnpm check-quality`, and `pnpm test` from the repository root.

## Adding or Updating a `@voloux/ui` Component

1. Create a kebab-case component directory under `packages/ui/src/components/<component-name>/` with canonical MVC subfolders (`components/`, `controllers/`, `models/`, `styles/`, `types/`, `constants/`, `tests/`, and `index.ts`).
2. Provide cross-platform renderers (`*.web.*`, `*.native.*`, `*.electron.*`) whenever the component touches platform APIs, and avoid reading `window` or `document` during SSR initial render.
3. Export the component from its domain barrel under `packages/ui/src/domains/<domain>.ts` and the root barrel `packages/ui/src/index.ts`.
4. Add a matching Storybook story under `apps/storybook/src/stories/<domain>/` and run `pnpm --filter @voloux/storybook run test` to verify `tests/storybook_coverage.test.ts` passes.
5. Update `docs/ui/usage-and-patterns.md` if component counts, exports, or configuration axes change.

## Synchronizing Embedded Bootstrap Icons

`@voloux/ui` embeds 2,078 Bootstrap Icons (`1.13.2`) as static vector path arrays. When upgrading the pinned Bootstrap Icons version:

1. Update `BootstrapIconSyncController.bootstrapIconsVersion` (and `expectedIconCount` if changed) in `scripts/sync_bootstrap_icons.mjs`.
2. Execute the sync script from the repository root.

   ```bash
   node scripts/sync_bootstrap_icons.mjs
   ```

3. Format regenerated files, rebuild `@voloux/ui`, and run the icon and Storybook test suites.

   ```bash
   pnpm format && pnpm --filter @voloux/ui run build && pnpm --filter @voloux/ui run test
   ```

## Documentation Maintenance Standards

1. Cite tracked TypeScript source files under `packages/*/src/` or workspace manifests in table `_Source:_` footers rather than gitignored `dist/` files.
2. Verify every code example against live exported symbols and prop types.
3. Keep operational steps in their single canonical guide and cross-link from [docs/README.md](./docs/README.md).
4. Format all Markdown files with `pnpm format` before committing.

## Pre-Pull-Request Verification Gate

Run the exact verification sequence executed by the `verify` job in `.github/workflows/ci-publish.yml` before opening or updating a pull request:

1. Build all workspace packages.

   ```bash
   pnpm build
   ```

2. Run strict TypeScript typechecking across builds, CLIs, and tests.

   ```bash
   pnpm check-types
   ```

3. Verify formatting and type-aware lint rules with zero warnings.

   ```bash
   pnpm check-quality
   ```

4. Execute all `node:test` suites across packages and apps.

   ```bash
   pnpm test
   ```

5. Validate domain boundary auditors when editing `@voloux/server` or `@voloux/agents`.

   ```bash
   npx voloux-server audit boundaries packages/server/src
   node packages/agents/bin/voloux-agents.mjs audit boundaries packages/agents/src
   ```

6. Verify clean npm package packing without publishing.

   ```bash
   pnpm -r --filter './packages/*' publish --dry-run --no-git-checks --access public
   ```

Every command must exit with status `0` before requesting review.

## Release and npm Publishing Workflow

Automated npm publishing runs through `.github/workflows/ci-publish.yml`:

1. Bump the semantic version in each changed `packages/<name>/package.json` manifest inside a pull request targeting `main`.
2. Merge the pull request after the `verify` job passes.
3. On push to `main`, the `publish` job rebuilds `./packages/*` and publishes any package whose version does not yet exist on `https://registry.npmjs.org` using `secrets.NPM_TOKEN`.
4. To rehearse a release or publish a prerelease tag manually, trigger **CI and Publish Packages** via `workflow_dispatch` with `dry_run: true` or an explicit `tag` (for example, `next`).
