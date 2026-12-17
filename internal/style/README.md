# `@voloux/style`

`@voloux/style` is the internal TypeScript compiler configuration, linting, and formatting package for the `voloux` monorepo. It enforces strict, deterministic style, MVC architecture, file naming, type safety, and runtime boundary isolation across universal, Node.js, Web, React Native, and Electron TypeScript packages.

## Toolchain Architecture

This workspace runs TypeScript `7.0.2`, which removes the legacy JavaScript compiler API required by `typescript-eslint`. `@voloux/style` uses three minimal native packages with zero lifecycle build scripts:

| Package           | Version    | Role                                                                                                  |
| ----------------- | ---------- | ----------------------------------------------------------------------------------------------------- |
| `oxlint`          | `1.97.0`   | Native Rust linter with built-in rules, `defineConfig`, and JS plugin support                         |
| `oxlint-tsgolint` | `7.0.2009` | Native `typescript-go` type-aware lint engine matching TypeScript `7.0.2` semantics                   |
| `oxfmt`           | `0.82.0`   | Deterministic formatter with built-in import sorting, `package.json` sorting, and JSDoc normalization |

_Source: `internal/style/package.json`._

## Lint Presets and Runtime Isolation

Use `LintConfigController.create` from `@voloux/style/oxlint` to configure a package for its exact runtime target.

| Target              | Preset Export          | Allowed Runtime APIs                                                                     | Blocked Runtime Boundaries                                                                           |
| ------------------- | ---------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `"base"`            | `baseConfig`           | ES2024 and shared Node/Browser APIs (`fetch`, `URL`, `crypto`, `structuredClone`)        | All `node:*` imports, Node globals (`process`, `Buffer`), and Browser globals (`window`, `document`) |
| `"node"`            | `nodeConfig`           | ES2024 and Node.js `>=22` APIs (must use `node:` protocol)                               | Browser globals (`window`, `document`, `localStorage`, `sessionStorage`, `location`, `history`)      |
| `"web"`             | `webConfig`            | ES2024 and modern Browser DOM APIs                                                       | All `node:*` imports, Node globals (`process`, `Buffer`), and legacy `event` global                  |
| `"web-react"`       | `webReactConfig`       | All `"web"` APIs plus React 19, Hooks, and JSX accessibility rules                       | Same runtime blocks as `"web"`                                                                       |
| `"native-react"`    | `nativeReactConfig`    | ES2024, React 19, and React Native APIs                                                  | All `node:*` imports, Node globals, and Browser DOM globals                                          |
| `"electron-react"`  | `electronReactConfig`  | Context-isolated Electron renderer DOM APIs plus React 19, Hooks, and JSX accessibility  | Direct `node:*` imports and Node globals (`process`, `Buffer`, `require`) in renderer code           |
| `"universal-react"` | `universalReactConfig` | Universal React core with per-file overrides for `*.web.*`, `*.native.*`, `*.electron.*` | Enforces target-specific runtime isolation per platform file extension                               |

_Source: `internal/style/src/oxlint/constants/`._

### Standalone Package Configuration

```ts
import { LintConfigController } from "@voloux/style/oxlint";

export default LintConfigController.create({ target: "node", strictArchitecture: true });
```

### Nested Monorepo Package Configuration

Set `root: false` in nested packages under a root `oxlint.config.ts` so root-only options (`typeAware`, `denyWarnings`, and `reportUnusedDisableDirectives`) stay at the workspace root:

```ts
import { LintConfigController } from "@voloux/style/oxlint";

export default LintConfigController.create({
  target: "electron-react",
  root: false,
  strictArchitecture: true,
});
```

Pass `vitest: true` to enable strict Vitest rules on `**/*.{test,spec}.{ts,tsx,mts,cts}` files, `strictArchitecture: true` to enable all custom architecture rules, or `typeCheck: true` on a root config to surface TypeScript compiler diagnostics alongside lint diagnostics.

## Custom `voloux/*` Rules

`@voloux/style` ships a zero-dependency Oxlint JS plugin (`@voloux/style/plugin`) containing seven custom rules built on `BaseRuleController`:

- **`voloux/no-enum`:** Bans TypeScript `enum` declarations so all code remains `erasableSyntaxOnly` compliant across Node.js native type-stripping and Web bundlers; use string literal unions or `as const` objects instead.
- **`voloux/naming-convention`:** Enforces `PascalCase` for interfaces (without Hungarian `I` prefixes such as `IUser`), type aliases, classes, and generic type parameters. Functions, class methods, mutable variables, and parameters use `camelCase`, while JSX components in `.tsx` and `.jsx` files also accept `PascalCase`. Constants declared with `const` accept `camelCase`, `UPPER_SNAKE_CASE`, or `PascalCase`. Ambient `.d.ts` declarations are exempt.
- **`voloux/single-declaration-per-file`:** Enforces at most one top-level declaration (exported or unexported function, class, component, interface, type alias, or constant) per non-barrel code file.
- **`voloux/file-naming`:** Enforces `PascalCase` filenames for React component files (`.tsx`/`.jsx` outside stories and Next.js route conventions) and `snake_case` filenames for all non-component TypeScript and JavaScript files, preserving `.web`, `.native`, `.electron`, `.test`, and `.spec` suffixes.
- **`voloux/file-matches-export`:** Enforces exact stem parity between each non-barrel file name and its single exported symbol (`PascalCase` for components, `snake_case` for non-components).
- **`voloux/folder-role-cohesion`:** Enforces consistent grouping subfolders (`models/`, `controllers/`, `components/`, `views/`, `types/`, `styles/`, `utils/`, `constants/`, `context/`, `hooks/`, `tests/`) and requires grouped module folders under component directories.
- **`voloux/mvc-architecture`:** Enforces unidirectional MVC boundaries across every module. Models cannot import Controllers, Views, or React; Views cannot import Models directly or own mutable state without a Controller; and Controllers coordinate Models without importing Views or JSX.

## Deterministic Formatting

Export `formatConfig` (or customize with `FormatConfigController.create`, which deep-merges `ignorePatterns`, `sortImports`, `sortPackageJson`, and `jsdoc` with defaults) from `@voloux/style/oxfmt`:

```ts
export { formatConfig as default } from "@voloux/style/oxfmt";
```

Formatting invariants enforce a 100-character print width, two-space indentation, double quotes, semicolons, `"all"` trailing commas, LF line endings, and collapsed object literals (`objectWrap: "collapse"`). Oxfmt also sorts `package.json` keys and scripts, normalizes JSDoc blocks, and orders imports deterministically. Import sorting places side effects first, followed by value imports (`node:` builtins, external, workspace `@voloux/`, and relative paths) and `import type` statements in matching order.

## CLI Usage

The `voloux-style` binary wraps `oxlint` and `oxfmt` using the package's pinned binaries and ensures `oxlint-tsgolint` is on `PATH`:

```bash
voloux-style check [--type-check] .   # Verify formatting and type-aware linting
voloux-style fix .                    # Apply auto-fixes and canonical formatting
voloux-style lint .                   # Forward arguments to oxlint
voloux-style format .                 # Forward arguments to oxfmt
```

## TypeScript Compiler Presets (`tsconfig`)

`@voloux/style` exports seven strict TypeScript `7.0.2` compiler presets that match its lint targets 1:1:

| Export Path                                   | Target Environment        | Key Compiler Settings                                                                                                                               |
| --------------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@voloux/style/tsconfig/base.json`            | Universal (Node and Web)  | `es2024`, `nodenext`, `types: []`, `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` |
| `@voloux/style/tsconfig/node.json`            | Node.js `>=22`            | Extends `base.json` and enables `types: ["node"]`                                                                                                   |
| `@voloux/style/tsconfig/web.json`             | Browser / Web             | Extends `base.json` with `dom` and `dom.iterable` libs, `module: "esnext"`, `moduleResolution: "bundler"`, and `noEmit: true`                       |
| `@voloux/style/tsconfig/web-react.json`       | Web with React            | Extends `web.json` and enables `jsx: "react-jsx"`                                                                                                   |
| `@voloux/style/tsconfig/native-react.json`    | React Native              | Extends `base.json` with `jsx: "react-jsx"`, `module: "esnext"`, and `moduleResolution: "bundler"`                                                  |
| `@voloux/style/tsconfig/electron-react.json`  | Electron Renderer (React) | Extends `web-react.json` with `"electron"` and `"browser"` `customConditions`                                                                       |
| `@voloux/style/tsconfig/universal-react.json` | Universal Cross-Platform  | Extends `base.json` with `jsx: "react-jsx"` and platform-agnostic type isolation                                                                    |

_Source: `internal/style/tsconfig/`._

```json
{ "extends": "@voloux/style/tsconfig/web-react.json", "include": ["src"] }
```
