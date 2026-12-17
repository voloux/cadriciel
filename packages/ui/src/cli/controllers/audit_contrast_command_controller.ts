import { ContrastAuditController, TokenCompilerController } from "@voloux/ui/tokens";

import { ConfigFileLoader } from "../utils/config_file_loader.js";
import { BaseCliCommandController } from "./base_cli_command_controller.js";

import type { CliCommandResult } from "../types/cli_command_result.js";

export class AuditContrastCommandController extends BaseCliCommandController {
  readonly name = "audit-contrast";

  readonly valueFlags: readonly string[] = [];

  async execute(args: readonly string[]): Promise<CliCommandResult> {
    const { positionals } = this.parseArgs(args);
    const configPath = this.resolvePath(positionals[0], "voloux.config.json");
    const loaded = await ConfigFileLoader.load(configPath, this.name);
    if (!loaded.ok) {
      return loaded.result;
    }

    const tokens = TokenCompilerController.compile(loaded.config);
    const entries = ContrastAuditController.audit(tokens, loaded.config.color.contrast);
    const failed = entries.filter((entry) => !entry.passed);

    // Not a failure: the rendered colors are accessible. But a brand color that renders differently
    // from the configured hex is exactly what a brand-matching config needs to know about.
    const seedAdjustments = TokenCompilerController.findAdjustedSeedColors(tokens);

    return {
      exitCode: failed.length > 0 ? 1 : 0,
      command: this.name,
      configPath,
      contrastFailures: failed,
      seedAdjustments,
    };
  }
}
