import { runAuditContrastCommand } from "../commands/run-audit-contrast-command.js";
import { runCompileCommand } from "../commands/run-compile-command.js";
import { runInitCommand } from "../commands/run-init-command.js";
import { runValidateCommand } from "../commands/run-validate-command.js";

const USAGE = [
  "Usage: voloux-ui <command> [options]",
  "",
  "  init [--preset <name>] [--out <path>] [--force]   Write a starter voloux.config.json",
  "  validate [path]                                    Validate a configuration file",
  "  compile [path] [--out-dir <dir>] [--tailwind]      Emit CSS, native tokens, and JSON Schema",
  "  audit-contrast [path]                              Audit WCAG and APCA contrast",
].join("\n");

async function runCommand(command: string | undefined, rest: readonly string[]): Promise<number> {
  switch (command) {
    case "init": {
      return runInitCommand(rest);
    }
    case "validate": {
      return runValidateCommand(rest);
    }
    case "compile": {
      return runCompileCommand(rest);
    }
    case "audit-contrast": {
      return runAuditContrastCommand(rest);
    }
    default: {
      console.error(USAGE);
      return 1;
    }
  }
}

export async function runVolouxCli(args: readonly string[]): Promise<number> {
  const [command, ...rest] = args;
  try {
    return await runCommand(command, rest);
  } catch (error) {
    // File-system failures (unwritable output directory, permissions) end the command with a
    // readable message and a failing exit code rather than an unhandled rejection.
    console.error(
      `voloux-ui ${command ?? ""} failed: ${error instanceof Error ? error.message : String(error)}`,
    );
    return 1;
  }
}
