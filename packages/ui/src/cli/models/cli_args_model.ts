import type { ParsedCliArgs } from "../types/parsed_cli_args.js";

/**
 * Pure argument parser for `voloux-ui`. Splits raw argv entries into command name, positional
 * arguments, value flags (`--flag value` / `--flag=value`), and boolean switches.
 */
export class CliArgsModel {
  readonly command: string | undefined;
  readonly rest: readonly string[];

  constructor(rawArgs: readonly string[]) {
    const [command, ...rest] = rawArgs;
    this.command = command;
    this.rest = rest;
  }

  /**
   * Splits command arguments into positionals, value flags, and boolean switches. `valueFlags`
   * names the flags that consume the following argument (for example `--out-dir`), so that value is
   * never mistaken for a positional regardless of argument order.
   */
  static parseFlags(
    args: readonly string[],
    valueFlags: readonly string[],
    command?: string,
  ): ParsedCliArgs {
    const positionals: string[] = [];
    const values = new Map<string, string>();
    const switches = new Set<string>();

    for (let index = 0; index < args.length; index += 1) {
      const arg = args[index] ?? "";
      if (!arg.startsWith("--")) {
        positionals.push(arg);
        continue;
      }
      const separatorIndex = arg.indexOf("=");
      const name = separatorIndex === -1 ? arg : arg.slice(0, separatorIndex);
      if (!valueFlags.includes(name)) {
        switches.add(name);
        continue;
      }
      if (separatorIndex !== -1) {
        values.set(name, arg.slice(separatorIndex + 1));
        continue;
      }
      const next = args[index + 1];
      if (next !== undefined && !next.startsWith("--")) {
        values.set(name, next);
        index += 1;
      }
    }

    return { command, rest: args, positionals, values, switches };
  }

  isHelpRequest(): boolean {
    return this.command === "--help" || this.command === "-h";
  }

  parseCommandArgs(valueFlags: readonly string[]): ParsedCliArgs {
    return CliArgsModel.parseFlags(this.rest, valueFlags, this.command);
  }
}
