import { readFile } from "node:fs/promises";

import { ConfigController } from "@voloux/ui/config";

import type { ConfigLoadResult } from "../types/config_load_result.js";

/**
 * Reads, parses, and validates a `voloux.config.json` file. Every failure (missing or unreadable
 * file, malformed JSON, contract violations) is captured as a structured `CliCommandResult` so
 * commands can exit cleanly without crashing with a stack trace.
 */
export class ConfigFileLoader {
  static async load(path: string, command?: string): Promise<ConfigLoadResult> {
    let raw: string;
    try {
      raw = await readFile(path, "utf8");
    } catch (error) {
      return {
        ok: false,
        result: {
          exitCode: 1,
          command,
          configPath: path,
          errorMessage: `Cannot read ${path}: ${ConfigFileLoader.#describeError(error)}`,
        },
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      return {
        ok: false,
        result: {
          exitCode: 1,
          command,
          configPath: path,
          errorMessage: `${path} is not valid JSON: ${ConfigFileLoader.#describeError(error)}`,
        },
      };
    }

    const validation = ConfigController.validate(parsed);
    if (!validation.ok) {
      return {
        ok: false,
        result: { exitCode: 1, command, configPath: path, validationIssues: validation.issues },
      };
    }

    return { ok: true, config: validation.config };
  }

  static #describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
