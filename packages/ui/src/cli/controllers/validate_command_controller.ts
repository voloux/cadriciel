import { ConfigFileLoader } from "../utils/config_file_loader.js";
import { BaseCliCommandController } from "./base_cli_command_controller.js";

import type { CliCommandResult } from "../types/cli_command_result.js";

export class ValidateCommandController extends BaseCliCommandController {
  readonly name = "validate";

  readonly valueFlags: readonly string[] = [];

  async execute(args: readonly string[]): Promise<CliCommandResult> {
    const { positionals } = this.parseArgs(args);
    const configPath = this.resolvePath(positionals[0], "voloux.config.json");
    const loaded = await ConfigFileLoader.load(configPath, this.name);
    if (!loaded.ok) {
      return loaded.result;
    }
    return { exitCode: 0, command: this.name, configPath };
  }
}
