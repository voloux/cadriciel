import { resolve } from "node:path";
import { cwd } from "node:process";

import { CliArgsModel } from "../models/cli_args_model.js";

import type { CliCommandResult } from "../types/cli_command_result.js";
import type { ParsedCliArgs } from "../types/parsed_cli_args.js";

export abstract class BaseCliCommandController {
  abstract readonly name: string;

  abstract readonly valueFlags: readonly string[];

  abstract execute(args: readonly string[]): Promise<CliCommandResult>;

  protected parseArgs(args: readonly string[]): ParsedCliArgs {
    return CliArgsModel.parseFlags(args, this.valueFlags, this.name);
  }

  protected resolvePath(targetPath: string | undefined, fallback: string): string {
    return resolve(cwd(), targetPath ?? fallback);
  }
}
