import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import type { BoundaryAuditReport } from "../types/boundary_audit_report.js";

export class ArchitectureBoundaryAuditor {
  static readonly #DEFAULT_EXCLUDE_DIRS = new Set(["tests", "__tests__", "node_modules", "dist"]);
  static readonly #DEFAULT_EXCLUDE_FILES: readonly RegExp[] = [
    /\.test\.tsx?$/,
    /\.spec\.tsx?$/,
    /\.d\.ts$/,
  ];
  static readonly #BARE_NODE_BUILTINS = new Set([
    "assert",
    "async_hooks",
    "buffer",
    "child_process",
    "cluster",
    "crypto",
    "dgram",
    "diagnostics_channel",
    "dns",
    "events",
    "fs",
    "http",
    "http2",
    "https",
    "inspector",
    "module",
    "net",
    "os",
    "path",
    "perf_hooks",
    "process",
    "querystring",
    "readline",
    "repl",
    "stream",
    "string_decoder",
    "test",
    "timers",
    "tls",
    "tty",
    "url",
    "util",
    "v8",
    "vm",
    "wasi",
    "worker_threads",
    "zlib",
  ]);
  static readonly #IMPORT_REGEX =
    /(?:(?:import|export)\s+(?:type\s+)?(?:[^"'`]*?\s+from\s+)?|(?:import|require)\s*\(\s*)["']([^"']+)["']/g;

  static readonly #LAYER_FORBIDDEN: Readonly<Record<string, readonly string[]>> = {
    ports: [
      "node:",
      "/api-contract",
      "/bootstrap",
      "/cli",
      "/config",
      "/conformance",
      "/controller",
      "/crypto",
      "/database-cache",
      "/di",
      "/domain",
      "/execution-context",
      "/infrastructure",
      "/internal-service",
      "/observability",
      "/persistence",
      "/rpc-client",
      "/schema-engine",
      "/service",
    ],
    domain: [
      "node:",
      "/api-contract",
      "/controller",
      "/service",
      "/internal-service",
      "/persistence",
      "/database-cache",
      "/bootstrap",
    ],
    "api-contract": [
      "node:",
      "/controller",
      "/service",
      "/internal-service",
      "/persistence",
      "/database-cache",
      "/bootstrap",
      "/domain",
    ],
    controller: ["/internal-service", "/persistence", "/database-cache"],
    service: ["/controller", "/persistence", "/database-cache"],
    "internal-service": [
      "/api-contract",
      "/controller",
      "/service",
      "/database-cache",
      "node:http",
    ],
    persistence: [
      "/api-contract",
      "/controller",
      "/service",
      "/internal-service",
      "/database-cache",
    ],
  };

  static auditSourceMap(
    files: Readonly<Record<string, string>>,
    options?: {
      readonly excludeDirs?: readonly string[] | undefined;
      readonly excludeFilePatterns?: readonly RegExp[] | undefined;
      readonly extraLayerRules?: Readonly<Record<string, readonly string[]>> | undefined;
    },
  ): BoundaryAuditReport {
    const excludeDirs = new Set(
      options?.excludeDirs ?? [...ArchitectureBoundaryAuditor.#DEFAULT_EXCLUDE_DIRS],
    );
    const excludeFilePatterns =
      options?.excludeFilePatterns ?? ArchitectureBoundaryAuditor.#DEFAULT_EXCLUDE_FILES;
    const violations: Array<{
      readonly file: string;
      readonly line: number;
      readonly specifier: string;
      readonly rule: string;
    }> = [];

    for (const [relPath, content] of Object.entries(files)) {
      const normalized = relPath.replaceAll("\\", "/");
      if (
        ArchitectureBoundaryAuditor.#isExcludedPath(normalized, excludeDirs, excludeFilePatterns)
      ) {
        continue;
      }
      const topFolder = normalized.split("/")[0] ?? "";
      const baseForbidden = ArchitectureBoundaryAuditor.#LAYER_FORBIDDEN[topFolder] ?? [];
      const extraForbidden = options?.extraLayerRules?.[topFolder] ?? [];
      const forbidden =
        extraForbidden.length > 0 ? [...baseForbidden, ...extraForbidden] : baseForbidden;
      if (forbidden.length === 0) {
        continue;
      }

      const stripped = ArchitectureBoundaryAuditor.#stripCommentsPreservingLines(content);
      const regex = new RegExp(ArchitectureBoundaryAuditor.#IMPORT_REGEX.source, "g");
      let match = regex.exec(stripped);
      while (match !== null) {
        const specifier = match[1] ?? "";
        const line = stripped.slice(0, match.index).split("\n").length;
        for (const banned of forbidden) {
          let isMatch: boolean;
          if (banned === "node:") {
            const rootSpec = specifier.split("/")[0] ?? "";
            isMatch =
              specifier.startsWith("node:") ||
              ArchitectureBoundaryAuditor.#BARE_NODE_BUILTINS.has(rootSpec);
          } else if (banned.startsWith("/")) {
            isMatch = specifier.includes(`${banned}/`) || specifier.endsWith(banned);
          } else {
            isMatch =
              specifier === banned ||
              specifier.startsWith(`${banned}/`) ||
              (banned.startsWith("node:") && specifier === banned.slice(5));
          }
          if (isMatch) {
            violations.push({
              file: normalized,
              line,
              specifier,
              rule: `Layer "${topFolder}" must not import "${banned}"`,
            });
          }
        }
        match = regex.exec(stripped);
      }
    }

    return { passed: violations.length === 0, violations };
  }

  static async auditSrcDirectory(
    srcDir: string,
    options?: {
      readonly excludeDirs?: readonly string[] | undefined;
      readonly excludeFilePatterns?: readonly RegExp[] | undefined;
      readonly extraLayerRules?: Readonly<Record<string, readonly string[]>> | undefined;
    },
  ): Promise<BoundaryAuditReport> {
    const excludeDirs = new Set(
      options?.excludeDirs ?? [...ArchitectureBoundaryAuditor.#DEFAULT_EXCLUDE_DIRS],
    );
    const excludeFilePatterns =
      options?.excludeFilePatterns ?? ArchitectureBoundaryAuditor.#DEFAULT_EXCLUDE_FILES;
    const files = await ArchitectureBoundaryAuditor.#walkTsFiles(
      srcDir,
      excludeDirs,
      excludeFilePatterns,
    );
    const entries = await Promise.all(
      files.map(
        async (filePath) =>
          [
            relative(srcDir, filePath).replaceAll("\\", "/"),
            await readFile(filePath, "utf8"),
          ] as const,
      ),
    );
    const map: Record<string, string> = {};
    for (const [rel, text] of entries) {
      map[rel] = text;
    }
    return ArchitectureBoundaryAuditor.auditSourceMap(map, options);
  }

  static #isExcludedPath(
    normalizedPath: string,
    excludeDirs: ReadonlySet<string>,
    excludeFilePatterns: readonly RegExp[],
  ): boolean {
    const segments = normalizedPath.split("/");
    for (let i = 0; i < segments.length - 1; i += 1) {
      const seg = segments[i];
      if (seg !== undefined && excludeDirs.has(seg)) {
        return true;
      }
    }
    const fileName = segments.at(-1) ?? "";
    return excludeFilePatterns.some((pattern) => pattern.test(fileName));
  }

  static #stripCommentsPreservingLines(source: string): string {
    return source
      .replaceAll(/\/\*[\s\S]*?\*\//g, (block) => block.replaceAll(/[^\n]/g, " "))
      .replaceAll(/(^|[^:\\])\/\/[^\n]*/g, (_full, prefix: string) => prefix);
  }

  static async #walkTsFiles(
    dir: string,
    excludeDirs: ReadonlySet<string>,
    excludeFilePatterns: readonly RegExp[],
  ): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    const subdirs: string[] = [];
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!excludeDirs.has(entry.name)) {
          subdirs.push(fullPath);
        }
      } else if (
        entry.isFile() &&
        entry.name.endsWith(".ts") &&
        !excludeFilePatterns.some((pattern) => pattern.test(entry.name))
      ) {
        files.push(fullPath);
      }
    }
    const nested = await Promise.all(
      subdirs.map(async (sub) =>
        ArchitectureBoundaryAuditor.#walkTsFiles(sub, excludeDirs, excludeFilePatterns),
      ),
    );
    for (const batch of nested) {
      files.push(...batch);
    }
    return files;
  }
}
