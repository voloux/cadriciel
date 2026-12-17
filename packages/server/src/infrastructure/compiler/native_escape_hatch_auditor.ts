import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import type { NativeAuditReport } from "../types/native_audit_report.js";

export class NativeEscapeHatchAuditor {
  static readonly #DEFAULT_EXCLUDE_DIRS = new Set(["tests", "__tests__", "node_modules", "dist"]);
  static readonly #DEFAULT_EXCLUDE_FILES: readonly RegExp[] = [
    /\.test\.tsx?$/,
    /\.spec\.tsx?$/,
    /\.d\.ts$/,
  ];
  static readonly #CALL_START_PATTERN = /\bwithNative\s*(?:<|\()/g;
  static readonly #VENDOR_FIELD_PATTERN = /\bvendor\s*:\s*["'`]([^"'`]+)["'`]/;

  static scanSourceMap(
    files: Readonly<Record<string, string>>,
    options?: {
      readonly excludeDirs?: readonly string[] | undefined;
      readonly excludeFilePatterns?: readonly RegExp[] | undefined;
    },
  ): NativeAuditReport {
    const excludeDirs = new Set(
      options?.excludeDirs ?? [...NativeEscapeHatchAuditor.#DEFAULT_EXCLUDE_DIRS],
    );
    const excludeFilePatterns =
      options?.excludeFilePatterns ?? NativeEscapeHatchAuditor.#DEFAULT_EXCLUDE_FILES;
    const sites: Array<{ readonly file: string; readonly line: number; readonly vendor: string }> =
      [];
    const byVendor: Record<string, number> = {};

    for (const [file, content] of Object.entries(files)) {
      const normalized = file.replaceAll("\\", "/");
      if (NativeEscapeHatchAuditor.#isExcludedPath(normalized, excludeDirs, excludeFilePatterns)) {
        continue;
      }
      const stripped = NativeEscapeHatchAuditor.#stripCommentsPreservingLines(content);
      const regex = new RegExp(NativeEscapeHatchAuditor.#CALL_START_PATTERN.source, "g");
      let match = regex.exec(stripped);
      while (match !== null) {
        const argObject = NativeEscapeHatchAuditor.#extractFirstArgObject(stripped, match.index);
        if (argObject !== null) {
          const vendorMatch = NativeEscapeHatchAuditor.#VENDOR_FIELD_PATTERN.exec(argObject);
          if (vendorMatch !== null) {
            const vendor = vendorMatch[1] ?? "unknown";
            const line = stripped.slice(0, match.index).split("\n").length;
            sites.push({ file: normalized, line, vendor });
            byVendor[vendor] = (byVendor[vendor] ?? 0) + 1;
          }
        }
        match = regex.exec(stripped);
      }
    }

    return { totalCallSites: sites.length, byVendor, sites };
  }

  static async scanDirectory(
    rootDir: string,
    options?: {
      readonly excludeDirs?: readonly string[] | undefined;
      readonly excludeFilePatterns?: readonly RegExp[] | undefined;
    },
  ): Promise<NativeAuditReport> {
    const excludeDirs = new Set(
      options?.excludeDirs ?? [...NativeEscapeHatchAuditor.#DEFAULT_EXCLUDE_DIRS],
    );
    const excludeFilePatterns =
      options?.excludeFilePatterns ?? NativeEscapeHatchAuditor.#DEFAULT_EXCLUDE_FILES;
    const sourceMap: Record<string, string> = {};
    const filePaths = await NativeEscapeHatchAuditor.#walkTsFiles(
      rootDir,
      excludeDirs,
      excludeFilePatterns,
    );
    const contents = await Promise.all(
      filePaths.map(
        async (filePath) =>
          [
            relative(rootDir, filePath).replaceAll("\\", "/"),
            await readFile(filePath, "utf8"),
          ] as const,
      ),
    );
    for (const [relPath, text] of contents) {
      sourceMap[relPath] = text;
    }
    return NativeEscapeHatchAuditor.scanSourceMap(sourceMap, options);
  }

  static #extractFirstArgObject(source: string, startIndex: number): string | null {
    let idx = source.indexOf("withNative", startIndex) + "withNative".length;
    while (idx < source.length && /\s/.test(source[idx] ?? "")) {
      idx += 1;
    }
    if (source[idx] === "<") {
      let angleDepth = 0;
      while (idx < source.length) {
        const ch = source[idx];
        if (ch === "<") {
          angleDepth += 1;
        } else if (ch === ">") {
          angleDepth -= 1;
          if (angleDepth === 0) {
            idx += 1;
            break;
          }
        }
        idx += 1;
      }
      while (idx < source.length && /\s/.test(source[idx] ?? "")) {
        idx += 1;
      }
    }
    if (source[idx] !== "(") {
      return null;
    }
    idx += 1;
    while (idx < source.length && /\s/.test(source[idx] ?? "")) {
      idx += 1;
    }
    if (source[idx] !== "{") {
      return null;
    }
    const objStart = idx;
    let braceDepth = 0;
    let inQuote: string | null = null;
    while (idx < source.length) {
      const ch = source[idx];
      if (inQuote !== null) {
        if (ch === "\\") {
          idx += 2;
          continue;
        }
        if (ch === inQuote) {
          inQuote = null;
        }
      } else if (ch === '"' || ch === "'" || ch === "`") {
        inQuote = ch;
      } else if (ch === "{") {
        braceDepth += 1;
      } else if (ch === "}") {
        braceDepth -= 1;
        if (braceDepth === 0) {
          return source.slice(objStart, idx + 1);
        }
      }
      idx += 1;
    }
    return null;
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
        NativeEscapeHatchAuditor.#walkTsFiles(sub, excludeDirs, excludeFilePatterns),
      ),
    );
    for (const batch of nested) {
      files.push(...batch);
    }
    return files;
  }
}
