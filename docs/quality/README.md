[Voloux Documentation Hub](../README.md) / Quality Suite

# `@voloux/quality` Documentation

`@voloux/quality` enforces deterministic TypeScript formatting, type-aware linting, runtime boundary isolation, and optional modular or MVC architecture checks across standalone repositories and multi-package monorepos. It bundles zero additional third-party runtime dependencies beyond three native binaries: `oxlint` (`1.97.0`), `oxlint-tsgolint` (`7.0.2009`), and `oxfmt` (`0.82.0`).

## Task and Subpath Navigation Matrix

Route each quality-engineering task to the matching document and `@voloux/quality` subpath export.

| Engineering Task                                                     | Documentation Guide                                     | Primary Subpath Exports                            |
| -------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------- |
| Wire Oxlint, Oxfmt, and compiler presets into a repo or monorepo     | [Quality Suite Guide](./README.md)                      | `@voloux/quality/oxlint`, `@voloux/quality/oxfmt`  |
| Inspect exact option types, `voloux/*` AST rules, and MVC boundaries | [API and Rules Reference](./api-and-rules-reference.md) | `@voloux/quality/plugin`, `@voloux/quality/oxlint` |
| Review strict TypeScript `7.0.2` compiler flags across all targets   | [API and Rules Reference](./api-and-rules-reference.md) | `@voloux/quality/tsconfig/<target>.json`           |
| Integrate programmatic CLI execution and exit codes                  | [API and Rules Reference](./api-and-rules-reference.md) | `@voloux/quality/cli`                              |

_Source: `packages/quality/package.json` and `docs/quality/` guide layout._

## Toolchain and Export Map

This package targets Node.js `>=22.0.0` and TypeScript `7.0.2`. Because TypeScript `7.0.2` removes the legacy JavaScript compiler API required by `typescript-eslint`, type-aware linting runs natively through `oxlint-tsgolint` (`typescript-go`).

| Subpath Export                           | Role                                                                                     |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `@voloux/quality`                        | Combined re-exports for Oxlint, Oxfmt, and the custom `voloux` Oxlint JS plugin          |
| `@voloux/quality/oxlint`                 | `LintConfigController`, `LintConfigModel`, runtime target presets, and TypeScript types  |
| `@voloux/quality/oxfmt`                  | `FormatConfigController`, `FormatConfigModel`, `formatConfig`, and default ignore lists  |
| `@voloux/quality/plugin`                 | Default-exported Oxlint JS plugin (`volouxPlugin`), rule controllers, and `AstUnitModel` |
| `@voloux/quality/cli`                    | Programmatic `QualityCliController`, `CliArgsModel`, and `CliUsageView` exports          |
| `@voloux/quality/tsconfig/<target>.json` | Seven strict TypeScript `7.0.2` compiler presets matching every `LintTarget` 1:1         |

_Source: `packages/quality/package.json`._

## Lint Presets and Architecture Options

Pass `preset` and optional `architecture` settings to `LintConfigController.create` from `@voloux/quality/oxlint`.

| Custom Rule (`voloux/*`)             | `recommended` (Default) | `strict` | `voloux` |
| ------------------------------------ | ----------------------- | -------- | -------- |
| `voloux/no-enum`                     | `error`                 | `error`  | `error`  |
| `voloux/naming-convention`           | `error`                 | `error`  | `error`  |
| `voloux/file-naming`                 | `off`                   | `error`  | `error`  |
| `voloux/single-declaration-per-file` | `off`                   | `error`  | `error`  |
| `voloux/file-matches-export`         | `off`                   | `error`  | `error`  |
| `voloux/folder-role-cohesion`        | `off`                   | `off`    | `error`  |
| `voloux/mvc-architecture`            | `off`                   | `off`    | `error`  |

_Source: `packages/quality/src/oxlint/models/lint_config_model.ts`._

Standard package entrypoints (`**/index.{ts,tsx}` and `**/index.{web,native,electron}.{ts,tsx}`) are exempt from `oxc/no-barrel-file` in every preset, while arbitrary non-index barrel files remain disallowed.

### Customizing Architecture Options

External repositories using the `voloux` preset can configure container folders, domain barrel files, and additional catch-all stems without modifying the plugin:

```ts
import { LintConfigController } from "@voloux/quality/oxlint";

export default LintConfigController.create({
  target: "universal-react",
  preset: "voloux",
  architecture: {
    groupedContainers: ["src/components", "src/primitives/components"],
    barrelPatterns: ["src/domains/*.ts"],
    bannedCatchAllStems: ["kitchen_sink"],
  },
});
```

- **`groupedContainers`:** Requires direct files inside each listed folder to live inside a named module subfolder (`<container>/<module-name>/...`).
- **`barrelPatterns`:** Exempts matching entrypoint barrel globs from `oxc/no-barrel-file`, `voloux/single-declaration-per-file`, `voloux/file-matches-export`, `voloux/folder-role-cohesion`, and `voloux/mvc-architecture`.
- **`bannedCatchAllStems`:** Extends the built-in catch-all filename blocklist (`types`, `utils`, `helpers`, `common`, `shared`, `misc`, and related stems) enforced by `voloux/folder-role-cohesion`.

### Mixed-Preset Monorepo Configuration

Keep root-only Oxlint options (`typeAware`, `denyWarnings`, and `reportUnusedDisableDirectives`) in the repository root config and set `root: false` in nested packages. Because every preset explicitly declares its `voloux/*` rule severities, nested packages can either tighten or relax presets relative to the root config:

```ts
// Root oxlint.config.ts
import { LintConfigController } from "@voloux/quality/oxlint";

export default LintConfigController.create({ target: "base", root: true, preset: "recommended" });
```

```ts
// packages/core/oxlint.config.ts
import { LintConfigController } from "@voloux/quality/oxlint";

export default LintConfigController.create({ target: "node", root: false, preset: "voloux" });
```

Pass `vitest: true` to enable strict Vitest rules on `**/*.{test,spec}.{ts,tsx,mts,cts}` files, or pass `typeCheck: true` on a root configuration to surface TypeScript compiler diagnostics alongside lint diagnostics.

## Custom `voloux/*` Rule Reference

`@voloux/quality/plugin` ships seven zero-dependency AST rules built on `BaseRuleController`:

- **`voloux/no-enum`:** Bans TypeScript `enum` declarations so source files remain `erasableSyntaxOnly` compliant across Node.js native type-stripping and bundlers.
- **`voloux/naming-convention`:** Enforces `PascalCase` for interfaces (rejecting Hungarian `I` prefixes such as `IUser`), type aliases, classes, and generic type parameters. Functions, methods, mutable variables, and parameters use `camelCase`, while `const` bindings accept `camelCase`, `UPPER_SNAKE_CASE`, or `PascalCase`, JSX components accept `PascalCase`, and ambient `.d.ts` files are exempt.
- **`voloux/file-naming`:** Enforces `PascalCase` filenames for React components and stories, `snake_case` for non-component files and tests, and `kebab-case` for source directories, while preserving `.web`, `.native`, `.electron`, `.test`, and `.spec` suffixes.
- **`voloux/single-declaration-per-file`:** Enforces at most one top-level declaration per non-barrel code file.
- **`voloux/file-matches-export`:** Enforces stem parity between each non-barrel filename and its single exported symbol.
- **`voloux/folder-role-cohesion`:** Bans catch-all filenames, enforces grouped subfolders inside configured `groupedContainers`, requires `.test`/`.spec` suffixes inside `tests/`, and checks symbol role parity across canonical MVC folders (`models/`, `controllers/`, `views/`, `components/`, `hooks/`, `types/`, `constants/`, `presets/`, `context/`, `adapters/`, `styles/`, `utils/`).
- **`voloux/mvc-architecture`:** Enforces unidirectional MVC layer boundaries across every module. Models cannot import React, controllers, views, components, or hooks; controllers cannot import views or components; non-UI views cannot import controllers; and UI components cannot value-import models directly.

## Deterministic Formatting (`@voloux/quality/oxfmt`)

Re-export `formatConfig` directly for neutral defaults (`internalPattern: ["#/", "@/", "~/"]`), or call `FormatConfigController.create` to register workspace package scopes and deep-merge `ignorePatterns`, `sortImports`, `sortPackageJson`, and `jsdoc`:

```ts
import { FormatConfigController } from "@voloux/quality/oxfmt";

export default FormatConfigController.create({
  internalPatterns: ["@acme/"],
  ignorePatterns: ["generated/**"],
});
```

Formatting defaults enforce a 100-character print width, two-space indentation, double quotes, semicolons, `"all"` trailing commas, LF line endings, collapsed object literals (`objectWrap: "collapse"`), sorted `package.json` keys and scripts, normalized JSDoc blocks, and ignored lockfiles (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `bun.lock`).

## TypeScript Compiler Presets (`tsconfig`)

Every `tsconfig` preset enforces `es2024`, `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, and `noUncheckedSideEffectImports`.

| Export Path                                     | Target Environment        | Key Additions Over `base.json`                                                                    |
| ----------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------- |
| `@voloux/quality/tsconfig/base.json`            | Universal (Node and Web)  | `nodenext`, `types: []`, declaration and source maps, full strictness                             |
| `@voloux/quality/tsconfig/node.json`            | Node.js `>=22`            | Enables `types: ["node"]`                                                                         |
| `@voloux/quality/tsconfig/web.json`             | Browser / Web             | Adds `dom` and `dom.iterable` libs, `module: "esnext"`, `moduleResolution: "bundler"`, `noEmit`   |
| `@voloux/quality/tsconfig/web-react.json`       | Web with React            | Extends `web.json` with `jsx: "react-jsx"`                                                        |
| `@voloux/quality/tsconfig/native-react.json`    | React Native              | `jsx: "react-jsx"`, `module: "esnext"`, `moduleResolution: "bundler"`, `"react-native"` condition |
| `@voloux/quality/tsconfig/electron-react.json`  | Electron Renderer (React) | Extends `web-react.json` with `"electron"` and `"browser"` `customConditions`                     |
| `@voloux/quality/tsconfig/universal-react.json` | Universal Cross-Platform  | Adds `dom`, `dom.iterable`, and `jsx: "react-jsx"` with `types: []`                               |

_Source: `packages/quality/tsconfig/`._

## CLI Reference (`voloux-quality`)

`voloux-quality` resolves the pinned `oxlint`, `oxfmt`, and `oxlint-tsgolint` binaries automatically across pnpm isolated stores, hoisted npm/yarn trees, and monorepo workspaces.

```bash
voloux-quality check [--type-check] [paths...]   # Run oxfmt --check and oxlint
voloux-quality fix [paths...]                    # Run oxlint --fix followed by oxfmt --write
voloux-quality lint [args...]                    # Forward raw flags to oxlint
voloux-quality format [args...]                  # Forward raw flags to oxfmt
voloux-quality --version                         # Print package version
voloux-quality --help                            # Print CLI usage
```
