[Voloux Documentation Hub](../README.md) / [Quality Suite](./README.md) / API and Rules Reference

# `@voloux/quality` API and Rules Reference

This specification defines every programmatic export, configuration option, custom `voloux/*` AST rule, TypeScript `7.0.2` compiler preset, and CLI exit code provided by `@voloux/quality`.

| Field              | Value                                                                       |
| ------------------ | --------------------------------------------------------------------------- |
| Package Version    | `0.1.0`                                                                     |
| Runtime Toolchain  | Node.js `>=22.0.0`, TypeScript `7.0.2`, `oxlint` `1.97.0`, `oxfmt` `0.82.0` |
| Type-Aware Engine  | `oxlint-tsgolint` `7.0.2009` (`typescript-go`)                              |
| Normative Standard | RFC 2119 (`MUST`, `MUST NOT`, `SHOULD`, `MAY`)                              |

_Source: `packages/quality/package.json`._

## 1. Lint Configuration API (`@voloux/quality/oxlint`)

`LintConfigController.create(options?)` compiles a validated `OxlintConfig` combining the selected runtime target preset, tiered `voloux/*` rule severities, barrel exemptions, and optional root-level type-aware flags.

| Option         | Type                        | Default         | Behavior                                                                                                             |
| -------------- | --------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| `target`       | `LintTarget`                | `"base"`        | Selects environment preset (`base`, `node`, `web`, `web-react`, `native-react`, `electron-react`, `universal-react`) |
| `preset`       | `LintPreset`                | `"recommended"` | Sets `voloux/*` custom rule severities (`recommended`, `strict`, or `voloux`)                                        |
| `root`         | `boolean`                   | `true`          | Emits root-only Oxlint `options` (`typeAware`, `denyWarnings`, `reportUnusedDisableDirectives`)                      |
| `typeCheck`    | `boolean`                   | `false`         | Enables TypeScript compiler diagnostics alongside lint diagnostics when `root` is `true`                             |
| `vitest`       | `boolean`                   | `false`         | Appends `vitestConfig` overrides for `**/*.{test,spec}.{ts,tsx,mts,cts}` files                                       |
| `architecture` | `LintArchitectureOptions`   | `undefined`     | Configures `groupedContainers`, `barrelPatterns`, and `bannedCatchAllStems`                                          |
| `ignores`      | `readonly string[]`         | `[]`            | Appends custom glob exclusions to `DEFAULT_IGNORES`                                                                  |
| `overrides`    | `readonly OxlintOverride[]` | `[]`            | Appends custom file-scoped overrides after built-in barrel overrides                                                 |
| `rules`        | `OxlintConfig["rules"]`     | `undefined`     | Merges consumer rule overrides on top of resolved preset rules                                                       |

_Source: `packages/quality/src/oxlint/types/lint_config_options.ts` and `packages/quality/src/oxlint/models/lint_config_model.ts`._

### Architecture Options (`LintArchitectureOptions`)

| Field                 | Type                | Default                                                        | Enforcement Scope                                                                                |
| --------------------- | ------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `groupedContainers`   | `readonly string[]` | Built-in defaults                                              | Requires files directly under each container to reside inside named module subfolders            |
| `barrelPatterns`      | `readonly string[]` | `**/index.{ts,tsx}`, `**/index.{web,native,electron}.{ts,tsx}` | Exempts matching globs from barrel, single-declaration, filename-parity, cohesion, and MVC rules |
| `bannedCatchAllStems` | `readonly string[]` | 17 built-in stems (`BANNED_CATCH_ALL_STEMS`)                   | Appends forbidden catch-all filename stems to `voloux/folder-role-cohesion`                      |

_Source: `packages/quality/src/oxlint/types/lint_architecture_options.ts` and `packages/quality/src/plugin/constants/banned_catch_all_stems.ts`._

Built-in banned catch-all stems block `types`, `utils`, `helpers`, `constants`, `common`, `shared`, `misc`, `components`, `hooks`, `models`, `controllers`, `views`, `adapters`, `styles`, `machines`, and `commands` as standalone module stems.

## 2. Formatting Configuration API (`@voloux/quality/oxfmt`)

`FormatConfigController.create(overrides?)` deep-merges consumer overrides with `formatConfig` and `DEFAULT_FORMAT_IGNORES`.

| Export                   | Signature or Type                                                             | Responsibility                                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `FormatConfigController` | `FormatConfigController.create(overrides?: FormatConfigOptions): OxfmtConfig` | Builds canonical Oxfmt configuration with merged ignore lists and import sorting                                          |
| `FormatConfigModel`      | `new FormatConfigModel(overrides?: FormatConfigOptions)`                      | Merges `internalPatterns` into `sortImports`, `sortPackageJson`, and `jsdoc`                                              |
| `formatConfig`           | `OxfmtConfig`                                                                 | Neutral default configuration (100-column width, two-space indent, double quotes)                                         |
| `DEFAULT_FORMAT_IGNORES` | `readonly string[]`                                                           | Default ignore list covering lockfiles (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `bun.lock`) and build outputs |

_Source: `packages/quality/src/oxfmt/index.ts` and `packages/quality/src/oxfmt/types/format_config_options.ts`._

## 3. Custom AST Plugin and Rule Reference (`@voloux/quality/plugin`)

`@voloux/quality/plugin` default-exports `volouxPlugin` (`VolouxPlugin`) alongside `BaseRuleController`, `AstUnitModel`, and all seven rule controller classes.

| Rule ID                              | Controller Class                   | `recommended` | `strict` | `voloux` | Normative Requirement                                                                                         |
| ------------------------------------ | ---------------------------------- | ------------- | -------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| `voloux/no-enum`                     | `NoEnumRuleController`             | `error`       | `error`  | `error`  | Source files MUST NOT declare TypeScript `enum` blocks (`erasableSyntaxOnly` compatibility)                   |
| `voloux/naming-convention`           | `NamingConventionRuleController`   | `error`       | `error`  | `error`  | Interfaces (no `I` prefix), types, classes, and generics MUST use `PascalCase`; functions use `camelCase`     |
| `voloux/file-naming`                 | `FileNamingRuleController`         | `off`         | `error`  | `error`  | React components and stories MUST use `PascalCase`; other modules MUST use `snake_case`; folders `kebab-case` |
| `voloux/single-declaration-per-file` | `SingleDeclarationRuleController`  | `off`         | `error`  | `error`  | Non-barrel files MUST declare at most one top-level exported or internal program unit                         |
| `voloux/file-matches-export`         | `FileMatchesExportRuleController`  | `off`         | `error`  | `error`  | Each non-barrel filename stem MUST match its single exported symbol name                                      |
| `voloux/folder-role-cohesion`        | `FolderRoleCohesionRuleController` | `off`         | `off`    | `error`  | Rejects catch-all stems, enforces `groupedContainers`, requires `.test`/`.spec` in `tests/`, checks MVC roles |
| `voloux/mvc-architecture`            | `MvcArchitectureRuleController`    | `off`         | `off`    | `error`  | Enforces unidirectional MVC imports across `models/`, `controllers/`, `views/`, `components/`, and `hooks/`   |

_Source: `packages/quality/src/plugin/index.ts` and `packages/quality/src/oxlint/models/lint_config_model.ts`._

### Normative MVC Layer Boundary Matrix (`voloux/mvc-architecture`)

| Source Folder      | Forbidden Imports                                                    |
| ------------------ | -------------------------------------------------------------------- |
| `models/`          | React runtime, `controllers/`, `views/`, `components/`, and `hooks/` |
| `controllers/`     | `views/` and `components/`                                           |
| `views/` (non-UI)  | `controllers/`                                                       |
| `components/` (UI) | Value imports from `models/` (type-only imports remain permitted)    |

_Source: `packages/quality/src/plugin/controllers/mvc_architecture_rule_controller.ts`._

## 4. TypeScript Compiler Presets (`@voloux/quality/tsconfig/*`)

All seven compiler presets inherit the strict compiler baseline defined in `packages/quality/tsconfig/base.json`: `target: "es2024"`, `strict: true`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `noImplicitReturns: true`, `noFallthroughCasesInSwitch: true`, `noUncheckedSideEffectImports: true`, `isolatedModules: true`, and `moduleDetection: "force"`.

| Preset Export                                   | `module` / `moduleResolution` | `lib` / `types`                            | `jsx` / `customConditions`                                      |
| ----------------------------------------------- | ----------------------------- | ------------------------------------------ | --------------------------------------------------------------- |
| `@voloux/quality/tsconfig/base.json`            | `nodenext` / `nodenext`       | `["es2024"]` / `[]`                        | None                                                            |
| `@voloux/quality/tsconfig/node.json`            | `nodenext` / `nodenext`       | `["es2024"]` / `["node"]`                  | None                                                            |
| `@voloux/quality/tsconfig/web.json`             | `esnext` / `bundler`          | `["es2024", "dom", "dom.iterable"]`        | `noEmit: true`                                                  |
| `@voloux/quality/tsconfig/web-react.json`       | `esnext` / `bundler`          | Inherits `web.json`                        | `jsx: "react-jsx"`                                              |
| `@voloux/quality/tsconfig/native-react.json`    | `esnext` / `bundler`          | `["es2024"]` / `[]`                        | `jsx: "react-jsx"`, `customConditions: ["react-native"]`        |
| `@voloux/quality/tsconfig/electron-react.json`  | `esnext` / `bundler`          | Inherits `web-react.json`                  | `jsx: "react-jsx"`, `customConditions: ["electron", "browser"]` |
| `@voloux/quality/tsconfig/universal-react.json` | `nodenext` / `nodenext`       | `["es2024", "dom", "dom.iterable"]` / `[]` | `jsx: "react-jsx"`                                              |

_Source: `packages/quality/tsconfig/*.json`._

## 5. Programmatic CLI API and Exit Codes (`@voloux/quality/cli`)

`@voloux/quality/cli` exports `QualityCliController`, `CliArgsModel`, and `CliUsageView`. `QualityCliController.run(rawArgs)` resolves pinned `oxlint`, `oxlint-tsgolint`, and `oxfmt` binaries across pnpm isolated stores, hoisted npm trees, and monorepo workspaces.

| Command Invocation                             | Executed Subprocesses                                 | Exit Code `0` Condition                            | Exit Code `1` Condition                                      |
| ---------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| `voloux-quality check [--type-check] [paths…]` | `oxfmt --check` followed by `oxlint` (`--type-check`) | Both formatting and lint checks report zero errors | Invalid arguments, unformatted files, or any lint diagnostic |
| `voloux-quality fix [paths…]`                  | `oxlint --fix` followed by `oxfmt --write`            | Both auto-fix and formatting complete cleanly      | Invalid arguments or remaining unfixable lint errors         |
| `voloux-quality lint [args…]`                  | `oxlint` with forwarded arguments                     | Forwarded `oxlint` exit code equals `0`            | Forwarded `oxlint` exit code is non-zero                     |
| `voloux-quality format [args…]`                | `oxfmt` with forwarded arguments                      | Forwarded `oxfmt` exit code equals `0`             | Forwarded `oxfmt` exit code is non-zero                      |
| `voloux-quality --version` / `--help`          | Prints version or usage string to stdout              | Always returns `0`                                 | Unknown subcommands print usage and return `1`               |

_Source: `packages/quality/src/cli/controllers/quality_cli_controller.ts` and `packages/quality/src/cli/models/cli_args_model.ts`._
