import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import type { BoundaryAuditReport } from "../types/boundary_audit_report.js";

export class ArchitectureBoundaryAuditor {
  static readonly #IMPORT_REGEX =
    /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;

  static readonly #LAYER_FORBIDDEN: Readonly<Record<string, readonly string[]>> = {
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

  static auditSourceMap(files: Readonly<Record<string, string>>): BoundaryAuditReport {
    const violations: Array<{
      readonly file: string;
      readonly line: number;
      readonly specifier: string;
      readonly rule: string;
    }> = [];

    for (const [relPath, content] of Object.entries(files)) {
      const normalized = relPath.replaceAll("\\", "/");
      const topFolder = normalized.split("/")[0] ?? "";
      const forbidden = ArchitectureBoundaryAuditor.#LAYER_FORBIDDEN[topFolder];
      if (forbidden === undefined) {
        continue;
      }

      const regex = new RegExp(ArchitectureBoundaryAuditor.#IMPORT_REGEX.source, "g");
      let match = regex.exec(content);
      while (match !== null) {
        const specifier = match[1] ?? "";
        const line = content.slice(0, match.index).split("\n").length;
        for (const banned of forbidden) {
          let isMatch: boolean;
          if (banned === "node:") {
            isMatch = specifier.startsWith("node:");
          } else if (banned.startsWith("/")) {
            isMatch = specifier.includes(`${banned}/`) || specifier.endsWith(banned);
          } else {
            isMatch = specifier === banned || specifier.startsWith(`${banned}/`);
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
        match = regex.exec(content);
      }
    }

    return { passed: violations.length === 0, violations };
  }

  static async auditSrcDirectory(srcDir: string): Promise<BoundaryAuditReport> {
    const files = await ArchitectureBoundaryAuditor.#walkTsFiles(srcDir);
    const entries = await Promise.all(
      files.map(
        async (filePath) => [relative(srcDir, filePath), await readFile(filePath, "utf8")] as const,
      ),
    );
    const map: Record<string, string> = {};
    for (const [rel, text] of entries) {
      map[rel] = text;
    }
    return ArchitectureBoundaryAuditor.auditSourceMap(map);
  }

  static async #walkTsFiles(dir: string): Promise<string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const files: string[] = [];
    const subdirs: string[] = [];
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        subdirs.push(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".ts")) {
        files.push(fullPath);
      }
    }
    const nested = await Promise.all(
      subdirs.map(async (sub) => ArchitectureBoundaryAuditor.#walkTsFiles(sub)),
    );
    for (const batch of nested) {
      files.push(...batch);
    }
    return files;
  }
}
