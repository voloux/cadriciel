import { collectConfigIssues } from "./collect-config-issues.js";
import { resolveConfig } from "./resolve-config.js";

import type { ConfigValidationResult } from "../types/config-validation-result.js";
import type { VolouxConfig } from "../types/voloux-config.js";

function isValidatedConfig(input: unknown, issueCount: number): input is VolouxConfig {
  return issueCount === 0 && typeof input === "object" && input !== null;
}

/**
 * Validates an untrusted value against the full `VolouxConfig` contract described by `configSchema`
 * (required axes, enum literals, numeric bounds, color formats, and unknown keys at every nesting
 * level) and, when it is valid, resolves it.
 */
export function validateConfig(input: unknown): ConfigValidationResult {
  const issues = collectConfigIssues(input, "full");
  if (!isValidatedConfig(input, issues.length)) {
    return { ok: false, config: null, issues };
  }
  return { ok: true, config: resolveConfig(input), issues: [] };
}
