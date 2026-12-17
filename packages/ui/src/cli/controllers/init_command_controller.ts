import { writeFile } from "node:fs/promises";

import { validPresets } from "@voloux/ui/config";

import { BaseCliCommandController } from "./base_cli_command_controller.js";

import type { PartialVolouxConfig, VolouxPreset } from "@voloux/ui/config";

import type { CliCommandResult } from "../types/cli_command_result.js";

export class InitCommandController extends BaseCliCommandController {
  readonly name = "init";

  readonly valueFlags: readonly string[] = ["--preset", "--out"];

  static #isAlreadyExistsError(error: unknown): boolean {
    return error instanceof Error && "code" in error && error.code === "EEXIST";
  }

  async execute(args: readonly string[]): Promise<CliCommandResult> {
    const { values, switches } = this.parseArgs(args);
    const requestedPreset = values.get("--preset") ?? "liquid-glass";
    const preset: VolouxPreset | undefined = validPresets.find(
      (entry) => entry === requestedPreset,
    );
    if (preset === undefined) {
      return {
        exitCode: 1,
        command: this.name,
        errorMessage: `Unknown preset "${requestedPreset}". Expected one of: ${validPresets.join(", ")}.`,
      };
    }

    const outPath = this.resolvePath(values.get("--out"), "voloux.config.json");
    const starter: PartialVolouxConfig = {
      preset,
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 10 },
    };
    const payload = {
      $schema: "https://voloux.dev/schemas/config-v1.json",
      version: "1.0",
      ...starter,
    };

    try {
      // "wx" fails instead of silently replacing a configuration that already exists.
      await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, {
        encoding: "utf8",
        flag: switches.has("--force") ? "w" : "wx",
      });
    } catch (error) {
      if (InitCommandController.#isAlreadyExistsError(error)) {
        return {
          exitCode: 1,
          command: this.name,
          configPath: outPath,
          errorMessage: `${outPath} already exists. Pass --force to overwrite it.`,
        };
      }
      throw error;
    }

    return { exitCode: 0, command: this.name, configPath: outPath };
  }
}
