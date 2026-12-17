import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import type { NativeAuditReport } from "../types/native_audit_report.js";

export class NativeEscapeHatchAuditor {
  static readonly #WITH_NATIVE_PATTERN =
    /withNative\s*(?:<[^>]*>)?\s*\(\s*\{[^}]*vendor\s*:\s*["'`]([^"'`]+)["'`]/g;

  static scanSourceMap(files: Readonly<Record<string, string>>): NativeAuditReport {
    const sites: Array<{ readonly file: string; readonly line: number; readonly vendor: string }> =
      [];
    const byVendor: Record<string, number> = {};

    for (const [file, content] of Object.entries(files)) {
      const regex = new RegExp(NativeEscapeHatchAuditor.#WITH_NATIVE_PATTERN.source, "g");
      let match = regex.exec(content);
      while (match !== null) {
        const vendor = match[1] ?? "unknown";
        const line = content.slice(0, match.index).split("\n").length;
        sites.push({ file, line, vendor });
        byVendor[vendor] = (byVendor[vendor] ?? 0) + 1;
        match = regex.exec(content);
      }
    }

    return { totalCallSites: sites.length, byVendor, sites };
  }

  static async scanDirectory(rootDir: string): Promise<NativeAuditReport> {
    const sourceMap: Record<string, string> = {};
    const filePaths = await NativeEscapeHatchAuditor.#walkTsFiles(rootDir);
    const contents = await Promise.all(
      filePaths.map(async (filePath) => [filePath, await readFile(filePath, "utf8")] as const),
    );
    for (const [filePath, text] of contents) {
      sourceMap[filePath] = text;
    }
    return NativeEscapeHatchAuditor.scanSourceMap(sourceMap);
  }

  static async #walkTsFiles(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    const subdirs: string[] = [];
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== "dist") {
        subdirs.push(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".ts")) {
        files.push(fullPath);
      }
    }
    const nested = await Promise.all(
      subdirs.map(async (sub) => NativeEscapeHatchAuditor.#walkTsFiles(sub)),
    );
    for (const batch of nested) {
      files.push(...batch);
    }
    return files;
  }
}
