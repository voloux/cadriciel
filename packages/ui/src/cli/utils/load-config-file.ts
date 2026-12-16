import { readFile } from "node:fs/promises";

import { validateConfig } from "@voloux/ui/config";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Reads, parses, and validates a `voloux.config.json` file. Every failure (missing or unreadable
 * file, malformed JSON, contract violations) is reported on stderr as a readable message and yields
 * `null`, so commands can exit with a non-zero status instead of crashing with a stack trace.
 */
export async function loadConfigFile(path: string): Promise<ResolvedVolouxConfig | null> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    console.error(`Cannot read ${path}: ${describeError(error)}`);
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    console.error(`${path} is not valid JSON: ${describeError(error)}`);
    return null;
  }

  const validation = validateConfig(parsed);
  if (!validation.ok) {
    console.error(
      `${path} has ${validation.issues.length} configuration issue${validation.issues.length === 1 ? "" : "s"}:`,
    );
    for (const issue of validation.issues) {
      console.error(`  ${issue.path === "" ? "/" : issue.path}: ${issue.message}`);
    }
    return null;
  }
  return validation.config;
}
