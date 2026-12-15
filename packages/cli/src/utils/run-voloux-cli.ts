import { runAuditContrastCommand } from "../commands/run-audit-contrast-command.js";
import { runCompileCommand } from "../commands/run-compile-command.js";
import { runInitCommand } from "../commands/run-init-command.js";
import { runValidateCommand } from "../commands/run-validate-command.js";

export async function runVolouxCli(args: readonly string[]): Promise<number> {
  const [command, ...rest] = args;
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
      console.error("Usage: voloux <init|validate|compile|audit-contrast> [options]");
      return 1;
    }
  }
}
