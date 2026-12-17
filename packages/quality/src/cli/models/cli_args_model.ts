import type { ParsedCliResult } from "../types/parsed_cli_result.js";

export class CliArgsModel {
  readonly command: string | undefined;
  readonly rest: readonly string[];

  constructor(rawArgs: readonly string[]) {
    const [command, ...rest] = rawArgs;
    this.command = command;
    this.rest = rest;
  }

  isHelpRequest(): boolean {
    return this.command === undefined || this.command === "--help" || this.command === "-h";
  }

  isVersionRequest(): boolean {
    return this.command === "--version" || this.command === "-v";
  }

  parseCombinedArgs(command: "check" | "fix"): ParsedCliResult {
    let typeCheck = false;
    const targets: string[] = [];

    for (const arg of this.rest) {
      if (command === "check" && arg === "--type-check") {
        typeCheck = true;
        continue;
      }

      if (arg.startsWith("-")) {
        return {
          ok: false,
          message: `Unsupported option "${arg}" for \`voloux-quality ${command}\`. Pass tool-specific flags via \`voloux-quality lint <args>\` or \`voloux-quality format <args>\`.`,
        };
      }

      targets.push(arg);
    }

    return { ok: true, typeCheck, targets: targets.length > 0 ? targets : ["."] };
  }
}
