import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

import type { BoundaryAuditReport } from "../types/boundary_audit_report.js";

export class PlaneBoundaryAuditor {
  static readonly BANNED_VENDOR_SDKS: readonly RegExp[] = [
    /^(?:openai|@anthropic-ai\/sdk|@google\/genai|@google\/generative-ai|@aws-sdk\/|langchain|@langchain\/|@azure\/)/,
  ];

  static readonly FORBIDDEN_BY_PLANE: Readonly<Record<string, readonly string[]>> = {
    contracts: [
      "node:",
      "control-plane",
      "model-gateway",
      "interaction",
      "execution",
      "knowledge-memory",
      "capabilities",
      "security-compliance",
      "observability-eval",
      "operations",
      "conformance",
      "cli",
    ],
    "security-compliance": [
      "control-plane",
      "model-gateway",
      "interaction",
      "execution",
      "knowledge-memory",
      "capabilities",
      "observability-eval",
      "operations",
      "conformance",
      "cli",
    ],
    "control-plane": ["execution", "interaction", "operations", "conformance", "cli"],
    "model-gateway": [
      "execution",
      "interaction",
      "knowledge-memory",
      "capabilities",
      "operations",
      "conformance",
      "cli",
    ],
    "knowledge-memory": ["execution", "interaction", "operations", "conformance", "cli"],
    capabilities: ["execution", "operations", "conformance", "cli"],
    interaction: ["execution", "operations", "conformance", "cli"],
    "observability-eval": ["operations", "conformance", "cli"],
  };

  static async auditSrcDirectory(srcDir: string): Promise<BoundaryAuditReport> {
    const files = await PlaneBoundaryAuditor.#collectTsFiles(srcDir);
    const violations: Array<{
      readonly file: string;
      readonly importSpecifier: string;
      readonly rule: string;
    }> = [];

    const contents = await Promise.all(
      files.map(async (filePath) => ({ filePath, content: await readFile(filePath, "utf8") })),
    );

    for (const { filePath, content } of contents) {
      const rel = relative(srcDir, filePath).replaceAll("\\", "/");
      const topPlane = rel.split("/")[0] ?? "";
      const forbidden = PlaneBoundaryAuditor.FORBIDDEN_BY_PLANE[topPlane] ?? [];

      const importMatches = [
        ...content.matchAll(/(?:import|export)\s+(?:type\s+)?[\s\S]*?from\s+["']([^"']+)["']/g),
      ];
      for (const match of importMatches) {
        const spec = match[1];
        if (spec === undefined) {
          continue;
        }
        for (const vendorPattern of PlaneBoundaryAuditor.BANNED_VENDOR_SDKS) {
          if (vendorPattern.test(spec)) {
            violations.push({ file: rel, importSpecifier: spec, rule: "ZERO_VENDOR_SDK_LOCK_IN" });
          }
        }
        for (const banned of forbidden) {
          if (banned === "node:" && spec.startsWith("node:")) {
            violations.push({
              file: rel,
              importSpecifier: spec,
              rule: "CONTRACTS_UNIVERSAL_ZERO_NODE",
            });
          } else if (
            banned !== "node:" &&
            (spec.includes(`/${banned}/`) || spec.endsWith(`/${banned}`) || spec === banned)
          ) {
            violations.push({
              file: rel,
              importSpecifier: spec,
              rule: `PLANE_BOUNDARY_${topPlane.toUpperCase()}_FORBIDS_${banned.toUpperCase()}`,
            });
          }
        }
      }
    }

    return { passed: violations.length === 0, filesScanned: files.length, violations };
  }

  static async #collectTsFiles(dir: string): Promise<readonly string[]> {
    const entries = await readdir(dir, { withFileTypes: true });
    const nested = await Promise.all(
      entries.map(async (entry): Promise<readonly string[]> => {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          return PlaneBoundaryAuditor.#collectTsFiles(full);
        }
        if (entry.isFile() && entry.name.endsWith(".ts")) {
          return [full];
        }
        return [];
      }),
    );
    return nested.flat();
  }
}
