import { collectConfigIssues, validateConfig } from "@voloux/ui/config";

import type { VolouxConfig } from "@voloux/ui/config";

import type { ImportedConfigResult } from "../types/imported-config-result.js";

function isValidatedVolouxConfig(value: unknown): value is VolouxConfig {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    collectConfigIssues(value, "full").length === 0
  );
}

export function parseImportedConfigJson(rawJson: string): ImportedConfigResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Unable to parse JSON input.",
      issues: [],
    };
  }

  const validation = validateConfig(parsed);
  if (!validation.ok || !isValidatedVolouxConfig(parsed)) {
    const first = validation.issues[0];
    return {
      ok: false,
      message:
        first === undefined
          ? "Invalid Voloux configuration."
          : `${first.path.length > 0 ? first.path : "/"}: ${first.message}`,
      issues: validation.issues,
    };
  }

  return { ok: true, config: parsed, resolved: validation.config };
}
