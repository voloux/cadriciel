import { resolve } from "node:path";
import { cwd as processCwd } from "node:process";

import { PqcRuntimeInspector } from "../../crypto/index.js";
import {
  ArchitectureBoundaryAuditor,
  NativeEscapeHatchAuditor,
} from "../../infrastructure/index.js";

import type { PqcRuntimeReport } from "../../crypto/index.js";
import type { BoundaryAuditReport, NativeAuditReport } from "../../infrastructure/index.js";
import type { CliResult } from "../types/cli_result.js";

export class ServerCliRunner {
  static readonly #DEFAULT_VERSION = "0.1.0";
  static readonly #DEFAULT_EXCLUDE_DIRS: readonly string[] = [
    "tests",
    "__tests__",
    "node_modules",
    "dist",
  ];
  static readonly #DEFAULT_EXCLUDE_FILES: readonly RegExp[] = [
    /\.test\.tsx?$/,
    /\.spec\.tsx?$/,
    /\.d\.ts$/,
  ];

  static async run(
    args: readonly string[],
    options?: { readonly cwd?: string | undefined; readonly version?: string | undefined },
  ): Promise<CliResult> {
    const parsed = ServerCliRunner.#parseArgs(args);
    if (!parsed.ok) {
      return { exitCode: 2, stdout: "", stderr: parsed.error };
    }

    const { positionals, help, version, format, strict, maxSites, excludes } = parsed.value;
    const [command, subcommand, targetArg, ...extraArgs] = positionals;

    if (help || command === "help") {
      return { exitCode: 0, stdout: ServerCliRunner.#usageText(), stderr: "" };
    }

    if (version) {
      return {
        exitCode: 0,
        stdout: options?.version ?? ServerCliRunner.#DEFAULT_VERSION,
        stderr: "",
      };
    }

    if (command === undefined) {
      return { exitCode: 0, stdout: ServerCliRunner.#usageText(), stderr: "" };
    }

    if (command === "audit" && subcommand === "runtime") {
      if (targetArg !== undefined) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: `Unexpected argument "${targetArg}" for "audit runtime".`,
        };
      }
      if (maxSites !== undefined) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: 'Flag "--max-sites" is only supported for "audit native".',
        };
      }
      if (excludes.length > 0) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: 'Flag "--exclude" is only supported for "audit boundaries" and "audit native".',
        };
      }

      const report = PqcRuntimeInspector.inspect();
      const stdout =
        format === "text"
          ? ServerCliRunner.#formatRuntimeText(report)
          : JSON.stringify(report, null, 2);

      if (strict) {
        const failures: string[] = [];
        if (!report.meetsNode24Floor) {
          failures.push(`Node ${report.nodeVersion} does not meet strict Node 24.7+ PQC floor`);
        }
        if (!report.meetsOpenSslFloor) {
          failures.push(`OpenSSL ${report.opensslVersion} does not meet OpenSSL 3.5+ floor`);
        }
        if (report.shimRequired) {
          failures.push("native PQC algorithms (ML-KEM-768, ML-DSA-65, SLH-DSA) are unavailable");
        }
        if (failures.length > 0) {
          return {
            exitCode: 1,
            stdout,
            stderr: `Strict PQC runtime audit failed: ${failures.join("; ")}.`,
          };
        }
      }
      return { exitCode: 0, stdout, stderr: "" };
    }

    if (command === "audit" && subcommand === "boundaries") {
      if (extraArgs.length > 0) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: `Unexpected extra argument "${extraArgs[0] ?? ""}" for "audit boundaries".`,
        };
      }
      if (strict) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: 'Flag "--strict" is only supported for "audit runtime".',
        };
      }
      if (maxSites !== undefined) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: 'Flag "--max-sites" is only supported for "audit native".',
        };
      }

      const baseDir = options?.cwd ?? processCwd();
      const target = resolve(baseDir, targetArg ?? "src");
      const excludeOptions = ServerCliRunner.#buildExcludeOptions(excludes);
      try {
        const report = await ArchitectureBoundaryAuditor.auditSrcDirectory(target, excludeOptions);
        const stdout =
          format === "text"
            ? ServerCliRunner.#formatBoundariesText(report)
            : JSON.stringify(report, null, 2);
        return {
          exitCode: report.passed ? 0 : 1,
          stdout,
          stderr: report.passed ? "" : "Architectural boundary violations detected.",
        };
      } catch (error) {
        return ServerCliRunner.#formatFilesystemError(target, error);
      }
    }

    if (command === "audit" && subcommand === "native") {
      if (extraArgs.length > 0) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: `Unexpected extra argument "${extraArgs[0] ?? ""}" for "audit native".`,
        };
      }
      if (strict) {
        return {
          exitCode: 2,
          stdout: "",
          stderr: 'Flag "--strict" is only supported for "audit runtime".',
        };
      }

      const baseDir = options?.cwd ?? processCwd();
      const target = resolve(baseDir, targetArg ?? "src");
      const excludeOptions = ServerCliRunner.#buildExcludeOptions(excludes);
      try {
        const report = await NativeEscapeHatchAuditor.scanDirectory(target, excludeOptions);
        const stdout =
          format === "text"
            ? ServerCliRunner.#formatNativeText(report)
            : JSON.stringify(report, null, 2);
        if (maxSites !== undefined && report.totalCallSites > maxSites) {
          return {
            exitCode: 1,
            stdout,
            stderr: `Native escape hatch call sites (${report.totalCallSites}) exceed --max-sites limit (${maxSites}).`,
          };
        }
        return { exitCode: 0, stdout, stderr: "" };
      } catch (error) {
        return ServerCliRunner.#formatFilesystemError(target, error);
      }
    }

    return {
      exitCode: 2,
      stdout: "",
      stderr: `Unknown command: ${positionals.join(" ")}. Run "voloux-server help" for usage.`,
    };
  }

  static #parseArgs(
    args: readonly string[],
  ):
    | {
        readonly ok: true;
        readonly value: {
          readonly positionals: readonly string[];
          readonly help: boolean;
          readonly version: boolean;
          readonly format: "json" | "text";
          readonly strict: boolean;
          readonly maxSites: number | undefined;
          readonly excludes: readonly string[];
        };
      }
    | { readonly ok: false; readonly error: string } {
    const positionals: string[] = [];
    const excludes: string[] = [];
    let help = false;
    let version = false;
    let format: "json" | "text" = "json";
    let strict = false;
    let maxSites: number | undefined;
    let afterSeparator = false;

    for (let idx = 0; idx < args.length; idx += 1) {
      const token = args[idx];
      if (token === undefined) {
        continue;
      }
      if (afterSeparator) {
        positionals.push(token);
        continue;
      }
      if (token === "--") {
        afterSeparator = true;
        continue;
      }
      if (token === "--help" || token === "-h") {
        help = true;
        continue;
      }
      if (token === "--version" || token === "-v") {
        version = true;
        continue;
      }
      if (token === "--strict") {
        strict = true;
        continue;
      }
      if (token === "--format" || token.startsWith("--format=")) {
        const rawVal = token === "--format" ? args[idx + 1] : token.slice("--format=".length);
        if (token === "--format") {
          idx += 1;
        }
        if (rawVal === undefined || (rawVal !== "json" && rawVal !== "text")) {
          return {
            ok: false,
            error: `Invalid value for --format: "${rawVal ?? ""}". Expected "json" or "text".`,
          };
        }
        format = rawVal;
        continue;
      }
      if (token === "--max-sites" || token.startsWith("--max-sites=")) {
        const rawVal = token === "--max-sites" ? args[idx + 1] : token.slice("--max-sites=".length);
        if (token === "--max-sites") {
          idx += 1;
        }
        if (rawVal === undefined || !/^\d+$/.test(rawVal)) {
          return {
            ok: false,
            error: `Invalid value for --max-sites: "${rawVal ?? ""}". Expected a non-negative integer.`,
          };
        }
        const parsedNum = Number.parseInt(rawVal, 10);
        if (!Number.isSafeInteger(parsedNum) || parsedNum < 0) {
          return {
            ok: false,
            error: `Invalid value for --max-sites: "${rawVal}". Expected a non-negative integer.`,
          };
        }
        maxSites = parsedNum;
        continue;
      }
      if (token === "--exclude" || token.startsWith("--exclude=")) {
        const rawVal = token === "--exclude" ? args[idx + 1] : token.slice("--exclude=".length);
        if (token === "--exclude") {
          idx += 1;
        }
        if (rawVal === undefined || rawVal.trim().length === 0) {
          return { ok: false, error: 'Flag "--exclude" requires a non-empty pattern value.' };
        }
        excludes.push(rawVal.trim());
        continue;
      }
      if (token.startsWith("-")) {
        return {
          ok: false,
          error: `Unknown flag: "${token}". Run "voloux-server --help" for usage.`,
        };
      }
      positionals.push(token);
    }

    return { ok: true, value: { positionals, help, version, format, strict, maxSites, excludes } };
  }

  static #buildExcludeOptions(
    excludes: readonly string[],
  ):
    | { readonly excludeDirs: readonly string[]; readonly excludeFilePatterns: readonly RegExp[] }
    | undefined {
    if (excludes.length === 0) {
      return undefined;
    }
    const excludeDirs = new Set<string>(ServerCliRunner.#DEFAULT_EXCLUDE_DIRS);
    const excludeFilePatterns: RegExp[] = [...ServerCliRunner.#DEFAULT_EXCLUDE_FILES];

    for (const rawPattern of excludes) {
      const cleaned = rawPattern.replaceAll(/^\/+|\/+$/g, "");
      if (cleaned.length === 0) {
        continue;
      }
      excludeDirs.add(cleaned);
      excludeFilePatterns.push(ServerCliRunner.#compileExcludeRegExp(cleaned));
    }

    return { excludeDirs: [...excludeDirs], excludeFilePatterns };
  }

  static #compileExcludeRegExp(pattern: string): RegExp {
    const escaped = pattern.replaceAll(/[.+^${}()|[\]\\]/g, "\\$&");
    if (pattern.includes("*") || pattern.includes("?")) {
      const globRegex = escaped.replaceAll("*", ".*").replaceAll("?", ".");
      return new RegExp(`^${globRegex}$`);
    }
    if (pattern.startsWith(".")) {
      return new RegExp(`${escaped}$`);
    }
    if (pattern.includes(".")) {
      return new RegExp(`^${escaped}$`);
    }
    return new RegExp(`^${escaped}(?:\\.tsx?)?$`);
  }

  static #formatFilesystemError(target: string, error: unknown): CliResult {
    const code =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      typeof error.code === "string"
        ? error.code
        : undefined;
    if (code === "ENOENT") {
      return { exitCode: 1, stdout: "", stderr: `Target directory not found: ${target} (ENOENT).` };
    }
    if (code === "EACCES" || code === "EPERM") {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `Permission denied reading target directory: ${target} (${code}).`,
      };
    }
    if (code === "ENOTDIR") {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `Target path is not a directory: ${target} (ENOTDIR).`,
      };
    }
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Audit failed for "${target}": ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  static #formatRuntimeText(report: PqcRuntimeReport): string {
    return [
      `Node.js: ${report.nodeVersion} (node24Floor=${String(report.meetsNode24Floor)}, node22ShimFloor=${String(report.meetsNode22ShimFloor)})`,
      `OpenSSL: ${report.opensslVersion} (opensslFloor=${String(report.meetsOpenSslFloor)})`,
      `Native PQC: ML-KEM-768=${String(report.nativeMlKem768)}, ML-DSA-65=${String(report.nativeMlDsa65)}, SLH-DSA=${String(report.nativeSlhDsa)}`,
      `Hybrid TLS: ${String(report.hybridTlsSupported)}, Shim Required: ${String(report.shimRequired)}`,
    ].join("\n");
  }

  static #formatBoundariesText(report: BoundaryAuditReport): string {
    if (report.passed) {
      return "Architecture boundary audit passed (0 violations).";
    }
    const lines = [`Architecture boundary audit failed (${report.violations.length} violations):`];
    for (const v of report.violations) {
      lines.push(`  - ${v.file}:${v.line} imports "${v.specifier}" (${v.rule})`);
    }
    return lines.join("\n");
  }

  static #formatNativeText(report: NativeAuditReport): string {
    const lines = [`Native escape hatch audit: ${report.totalCallSites} call site(s).`];
    const vendorEntries = Object.entries(report.byVendor);
    if (vendorEntries.length > 0) {
      lines.push(
        `By vendor: ${vendorEntries.map(([vendor, count]) => `${vendor}=${count}`).join(", ")}`,
      );
    }
    for (const site of report.sites) {
      lines.push(`  - ${site.file}:${site.line} (${site.vendor})`);
    }
    return lines.join("\n");
  }

  static #usageText(): string {
    return [
      "voloux-server CLI",
      "Usage:",
      "  voloux-server audit boundaries [srcDir] [--format json|text] [--exclude <pattern>]",
      "  voloux-server audit native [srcDir] [--format json|text] [--max-sites <n>] [--exclude <pattern>]",
      "  voloux-server audit runtime [--format json|text] [--strict]",
      "",
      "Options:",
      "  -h, --help             Show usage information",
      "  -v, --version          Show CLI version",
      "  --format <json|text>   Output format (default: json)",
      "  --strict               Enforce Node 24.7+/OpenSSL 3.5+ native PQC floor (audit runtime)",
      "  --max-sites <n>        Fail if native escape hatch call sites exceed n (audit native)",
      "  --exclude <pattern>    Exclude directory or file pattern (repeatable)",
    ].join("\n");
  }
}
