# `@voloux/quality`

`@voloux/quality` is a publishable TypeScript quality enforcement suite built on Oxlint, `oxlint-tsgolint`, Oxfmt, and strict TypeScript `7.0.2` compiler presets. External repositories and monorepos import it to enforce deterministic formatting, type-aware linting, runtime boundary isolation, and optional modular or MVC architecture rules through a single CLI (`voloux-quality`).

## Prerequisites

Verify these runtime and compiler requirements before installing `@voloux/quality`:

- **Node.js runtime:** Node.js `>=22.0.0`.
- **TypeScript compiler:** TypeScript `7.0.2` (or compatible `typescript-go` toolchain matching `oxlint-tsgolint`).

## Quick Start for External Repositories

Install `@voloux/quality` as a development dependency and wire three minimal configuration files at the repository root.

```bash
pnpm add -D @voloux/quality
```

Create `oxlint.config.ts` with the target runtime environment and desired quality preset (`recommended` by default):

```ts
import { LintConfigController } from "@voloux/quality/oxlint";

export default LintConfigController.create({ target: "node", preset: "recommended" });
```

Create `oxfmt.config.ts`, optionally registering your organization's package scope for internal import grouping:

```ts
import { FormatConfigController } from "@voloux/quality/oxfmt";

export default FormatConfigController.create({ internalPatterns: ["@acme/"] });
```

Extend the matching compiler preset in `tsconfig.json`:

```json
{ "extends": "@voloux/quality/tsconfig/node.json", "include": ["src"] }
```

Add root verification scripts to `package.json`:

```json
{
  "scripts": {
    "check-quality": "voloux-quality check .",
    "fix-quality": "voloux-quality fix .",
    "format": "voloux-quality format --write .",
    "lint": "voloux-quality lint"
  }
}
```

## Quality Presets

`@voloux/quality` ships three tiered lint presets so repositories can adopt strict TypeScript and runtime safety immediately and opt into stricter module and MVC governance as needed.

| Preset        | Enforced Rules                                                                                                                         | Typical Adoption Scope                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `recommended` | Strict type-aware TypeScript, Promise/async safety, ES2024/Unicorn/Import/JSDoc hygiene, runtime isolation, `no-enum`, naming rules    | Default for any external TypeScript repository without layout changes    |
| `strict`      | All `recommended` rules plus `voloux/file-naming`, `voloux/single-declaration-per-file`, and `voloux/file-matches-export`              | Repositories enforcing single-unit modular files without MVC directories |
| `voloux`      | All `strict` rules plus `voloux/folder-role-cohesion` (configurable containers and stems) and `voloux/mvc-architecture` layer boundary | Voloux monorepo packages and external MVC TypeScript codebases           |

_Source: `packages/quality/src/oxlint/models/lint_config_model.ts`._

## Runtime Targets and Compiler Presets

Every `LintTarget` pairs 1:1 with a strict `tsconfig` export path under `@voloux/quality/tsconfig/*`.

| Target            | Compiler Preset Export                          | Environment Scope                                                                        |
| ----------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `base`            | `@voloux/quality/tsconfig/base.json`            | Universal ES2024 and shared Node/Browser APIs (`fetch`, `URL`, `crypto`)                 |
| `node`            | `@voloux/quality/tsconfig/node.json`            | Node.js `>=22` APIs with required `node:` protocol imports and blocked DOM globals       |
| `web`             | `@voloux/quality/tsconfig/web.json`             | Browser DOM APIs with blocked `node:*` imports and Node globals                          |
| `web-react`       | `@voloux/quality/tsconfig/web-react.json`       | Browser DOM plus React 19, Hooks, and JSX accessibility rules                            |
| `native-react`    | `@voloux/quality/tsconfig/native-react.json`    | React Native with `"react-native"` export condition and blocked Node and DOM APIs        |
| `electron-react`  | `@voloux/quality/tsconfig/electron-react.json`  | Context-isolated Electron renderer with `"electron"` and `"browser"` custom conditions   |
| `universal-react` | `@voloux/quality/tsconfig/universal-react.json` | Cross-platform React core with per-extension rules for `*.web.*`, `*.native.*`, Electron |

_Source: `packages/quality/tsconfig/` and `packages/quality/src/oxlint/presets/`._

## CLI Commands

The `voloux-quality` binary invokes the pinned `oxlint`, `oxlint-tsgolint`, and `oxfmt` executables across pnpm, npm, and yarn layouts.

```bash
voloux-quality check [--type-check] [paths...]   # Verify formatting and type-aware linting
voloux-quality fix [paths...]                    # Run lint auto-fixes and canonical formatting
voloux-quality lint [args...]                    # Forward arguments directly to oxlint
voloux-quality format [args...]                  # Forward arguments directly to oxfmt
voloux-quality --version                         # Print the installed @voloux/quality version
```

## Documentation

Read the full documentation set in the repository:

- [Voloux Documentation Hub](../../docs/README.md)
- [Quality Suite Guide](../../docs/quality/README.md)
- [Quality API and Rules Reference](../../docs/quality/api-and-rules-reference.md)

## License

MIT. See [LICENSE](../../LICENSE).
