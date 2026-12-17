# Server CLI and Static Audit Runner

The `@voloux/server/cli` subpath and the bundled `voloux-server` binary provide deterministic command-line auditing for six-layer architectural import boundaries, native vendor escape-hatch call sites, and Node.js post-quantum cryptography runtime readiness. This element targets the Node.js runtime using `node:path` and `node:process`, exposing both an executable entrypoint (`packages/server/bin/voloux-server.mjs`) and a programmatic runner class (`ServerCliRunner`).

## Responsibilities

- **Architecture boundary enforcement:** Executes `ArchitectureBoundaryAuditor.auditSrcDirectory` via `audit boundaries` and exits non-zero whenever a core layer imports a forbidden dependency.
- **Native escape-hatch gating:** Executes `NativeEscapeHatchAuditor.scanDirectory` via `audit native` and enforces optional `--max-sites <n>` thresholds to contain provider lock-in.
- **Post-quantum runtime inspection:** Executes `PqcRuntimeInspector.inspect` via `audit runtime`, supporting `--strict` enforcement of the Node.js 24.7+ and OpenSSL 3.5+ native algorithm floors (`ML-KEM-768`, `ML-DSA-65`, `SLH-DSA`).
- **Dual output and deterministic exit codes:** Emits structured JSON by default or human-readable text with `--format text`, separating audit failures (exit code `1`) from CLI usage errors (exit code `2`).
- **Programmatic invocation:** Accepts argument arrays and `{ cwd, version }` overrides in `ServerCliRunner.run` without reading global process arguments or mutating process state.

## Usage

The CLI supports direct shell invocation through `voloux-server` and isolated programmatic invocation through `ServerCliRunner.run`.

### Command-Line Execution

```bash
npx voloux-server audit runtime --format text
npx voloux-server audit runtime --strict
npx voloux-server audit boundaries packages/server/src --format json
npx voloux-server audit native packages/server/src --max-sites 0 --exclude fixtures
```

### Programmatic Execution

```ts
import { ServerCliRunner } from "@voloux/server/cli";

const runtimeAudit = await ServerCliRunner.run(["audit", "runtime", "--format", "json"]);
const boundaryAudit = await ServerCliRunner.run(
  ["audit", "boundaries", "src", "--format", "text", "--exclude", "generated"],
  { cwd: "/path/to/service", version: "1.2.0" },
);

console.log(runtimeAudit.exitCode, boundaryAudit.exitCode);
```

## Exports, Props, and Options

The subpath exports one runner class and one result interface, while the package binary wires `process.argv` into `ServerCliRunner.run`.

### Programmatic Exports

| Export            | Kind      | Signature / Shape                                                                 | Defaults and Behavior                                                                                                                                                   |
| :---------------- | :-------- | :-------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ServerCliRunner` | Class     | `ServerCliRunner.run(args, options?) => Promise<CliResult>`                       | `options.cwd` defaults to `process.cwd()`; `options.version` defaults to `"0.1.0"`; catches filesystem errors (`ENOENT`, `EACCES`, `EPERM`, `ENOTDIR`) as exit code `1` |
| `CliResult`       | Interface | `{ readonly exitCode: number; readonly stdout: string; readonly stderr: string }` | Returned by `ServerCliRunner.run`; `bin/voloux-server.mjs` writes non-empty streams and sets `process.exitCode`                                                         |

_Source: `packages/server/src/cli/index.ts`, `cli-commands/server_cli_runner.ts`, `types/cli_result.ts`, and `packages/server/bin/voloux-server.mjs`._

### Commands, Flags, and Exit Codes

| Command / Flag              | Scope                              | Default            | Behavior and Constraints                                                                                                                                |
| :-------------------------- | :--------------------------------- | :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `audit boundaries [srcDir]` | Command                            | `srcDir = "src"`   | Scans TypeScript sources relative to `cwd`; exits `0` when passed, `1` on violations; rejects `--strict`, `--max-sites`, and extra positional arguments |
| `audit native [srcDir]`     | Command                            | `srcDir = "src"`   | Counts `withNative({ vendor })` sites; exits `1` when `totalCallSites` exceeds `--max-sites`; rejects `--strict` and extra positional arguments         |
| `audit runtime`             | Command                            | No positional args | Inspects Node.js, OpenSSL, native PQC algorithms, and hybrid TLS; rejects positional args, `--max-sites`, and `--exclude`                               |
| `help`, `-h`, `--help`      | Global                             | None               | Prints usage text to `stdout` and returns exit code `0` (also returned when invoked with no arguments)                                                  |
| `-v`, `--version`           | Global                             | `"0.1.0"`          | Prints `options.version` or default version string and returns exit code `0`                                                                            |
| `--format <json\|text>`     | All audit commands                 | `"json"`           | Supports `--format value` and `--format=value`; invalid values return exit code `2`                                                                     |
| `--strict`                  | `audit runtime`                    | `false`            | Fails with exit code `1` unless Node.js 24.7+ floor, OpenSSL 3.5+ floor, and native PQC algorithms pass                                                 |
| `--max-sites <n>`           | `audit native`                     | Unbounded          | Must be a non-negative safe integer; invalid values return exit code `2`                                                                                |
| `--exclude <pattern>`       | `audit boundaries`, `audit native` | Repeatable         | Merged with default excludes (`tests`, `__tests__`, `node_modules`, `dist`, `*.test.ts(x)`, `*.spec.ts(x)`, `*.d.ts`); `--` ends flag parsing           |

_Source: `packages/server/src/cli/cli-commands/server_cli_runner.ts`._

The `voloux-server` binary requires a built `dist/cli/index.js` artifact; invoking the binary before building exits with code `1` and instructs callers to run `pnpm --filter @voloux/server build`.

### Exit Codes and Exclude Pattern Semantics

| Category                 | Code / Pattern                | Resolution Behavior                                                                                                                     |
| :----------------------- | :---------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| Exit code `0`            | Success                       | Audit passed, help or usage text printed, or version string printed                                                                     |
| Exit code `1`            | Audit or I/O failure          | Boundary violations found, `--max-sites` exceeded, `--strict` floor unmet, or filesystem error (`ENOENT`, `EACCES`, `EPERM`, `ENOTDIR`) |
| Exit code `2`            | Usage error                   | Unknown command or flag, invalid `--format` or `--max-sites` value, unsupported subcommand flag, or unexpected positional argument      |
| `--exclude` glob         | Contains `*` or `?`           | Compiled into a full filename regular expression (`*` -> `.*`, `?` -> `.`) and added to excluded directory names                        |
| `--exclude` suffix       | Leading dot (e.g., `.gen.ts`) | Matched as a trailing filename suffix in addition to excluded directory names                                                           |
| `--exclude` stem or file | Bare name or dotted name      | Dotted names match exact filenames; bare names match `<name>`, `<name>.ts`, `<name>.tsx`, and matching directory names                  |

_Source: `packages/server/src/cli/cli-commands/server_cli_runner.ts`._

## Layout and Scoped Tests

- **`cli-commands/`:** Implements `ServerCliRunner`, flag parsing, glob exclusion compilation, and JSON/text formatters.
- **`types/`:** Defines the readonly `CliResult` interface.
- **`tests/`:** Verifies help and version output, flag validation, exit codes, strict runtime checks, boundary violations, and `--max-sites` enforcement.

Building `@voloux/server` precedes running the scoped test suite directly with Node.js:

```bash
pnpm --filter @voloux/server run build
node --test packages/server/src/cli/tests/cli.test.ts
```
