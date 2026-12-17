import { createHash } from "node:crypto";

import { AgentSpecYamlParser, createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { SkillBundle } from "../types/skill_bundle.js";

export class SkillPackageParser {
  static readonly MAX_RECOMMENDED_BODY_TOKENS = 5000;

  static parseSkillMd(input: {
    readonly skillMd: string;
    readonly scripts?: Readonly<Record<string, string>>;
    readonly references?: Readonly<Record<string, string>>;
    readonly assets?: Readonly<Record<string, string>>;
  }): Result<SkillBundle, AgentPlatformError> {
    const normalized = input.skillMd.replaceAll("\r\n", "\n").trimStart();
    if (!normalized.startsWith("---\n")) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          "SKILL.md must begin with YAML frontmatter delimited by ---.",
        ),
      );
    }
    const closingIdx = normalized.indexOf("\n---", 4);
    if (closingIdx === -1) {
      return err(
        createAgentError("VALIDATION_ERROR", "SKILL.md YAML frontmatter is missing closing ---."),
      );
    }
    const frontmatterRaw = normalized.slice(4, closingIdx);
    const body = normalized.slice(closingIdx + 4).trim();
    const parsed = AgentSpecYamlParser.parse(frontmatterRaw);
    if (!parsed.ok) {
      return err(parsed.error);
    }

    const fm = parsed.value;
    const name = fm["name"];
    const description = fm["description"];
    if (typeof name !== "string" || name.trim().length === 0) {
      return err(
        createAgentError("VALIDATION_ERROR", 'SKILL.md frontmatter requires non-empty "name".'),
      );
    }
    if (typeof description !== "string" || description.trim().length === 0) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          'SKILL.md frontmatter requires non-empty "description".',
        ),
      );
    }

    const rawAllowed = fm["allowed-tools"];
    const allowedTools: string[] = [];
    if (Array.isArray(rawAllowed)) {
      for (const item of rawAllowed) {
        if (typeof item === "string") {
          allowedTools.push(item);
        }
      }
    } else if (typeof rawAllowed === "string") {
      allowedTools.push(
        ...rawAllowed
          .split(/[\s,]+/)
          .map((item) => item.trim())
          .filter((item) => item.length > 0),
      );
    }

    const metadata: Record<string, string> = {};
    const rawMeta = fm["metadata"];
    if (typeof rawMeta === "object" && rawMeta !== null && !Array.isArray(rawMeta)) {
      for (const [k, v] of Object.entries(rawMeta)) {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          metadata[k] = String(v);
        }
      }
    }

    const scripts = { ...input.scripts };
    const references = { ...input.references };
    const assets = { ...input.assets };
    const digestSha256 = createHash("sha256")
      .update(JSON.stringify({ skillMd: input.skillMd, scripts, references, assets }))
      .digest("hex");

    return ok({
      name: name.trim(),
      description: description.trim(),
      ...(typeof fm["compatibility"] === "string" ? { compatibility: fm["compatibility"] } : {}),
      ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
      allowedTools,
      body,
      estimatedBodyTokens: Math.ceil(body.length / 4),
      digestSha256,
      scripts,
      references,
      assets,
    });
  }
}
