import { stdout } from "node:process";

import { CliArgsModel } from "../models/cli_args_model.js";
import { AuditContrastCommandController } from "./audit_contrast_command_controller.js";
import { CompileCommandController } from "./compile_command_controller.js";
import { InitCommandController } from "./init_command_controller.js";
import { ValidateCommandController } from "./validate_command_controller.js";

import type { CliCommandResult } from "../types/cli_command_result.js";
import type { CliOutputRenderer } from "../types/cli_output_renderer.js";

export class VolouxCliController {
  readonly #outputRenderer: CliOutputRenderer;
  readonly #initCommand = new InitCommandController();
  readonly #validateCommand = new ValidateCommandController();
  readonly #compileCommand = new CompileCommandController();
  readonly #auditContrastCommand = new AuditContrastCommandController();

  constructor(outputRenderer: CliOutputRenderer) {
    this.#outputRenderer = outputRenderer;
  }

  static #describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  async execute(rawArgs: readonly string[]): Promise<CliCommandResult> {
    const argsModel = new CliArgsModel(rawArgs);
    if (argsModel.isHelpRequest()) {
      return { exitCode: 0, showUsage: true };
    }

    try {
      switch (argsModel.command) {
        case "init": {
          return await this.#initCommand.execute(argsModel.rest);
        }
        case "validate": {
          return await this.#validateCommand.execute(argsModel.rest);
        }
        case "compile": {
          return await this.#compileCommand.execute(argsModel.rest);
        }
        case "audit-contrast": {
          return await this.#auditContrastCommand.execute(argsModel.rest);
        }
        default: {
          return { exitCode: 1, command: argsModel.command, showUsage: true };
        }
      }
    } catch (error) {
      // File-system failures (unwritable output directory, permissions) end the command with a
      // readable message and a failing exit code rather than an unhandled rejection.
      return {
        exitCode: 1,
        command: argsModel.command,
        errorMessage: `voloux-ui ${argsModel.command ?? ""} failed: ${VolouxCliController.#describeError(error)}`,
      };
    }
  }

  async run(rawArgs: readonly string[]): Promise<number> {
    const result = await this.execute(rawArgs);
    this.#emitResult(result);
    return result.exitCode;
  }

  #emitResult(result: CliCommandResult): void {
    if (result.showUsage === true) {
      if (result.exitCode === 0) {
        stdout.write(`${this.#outputRenderer.renderUsage()}\n`);
      } else {
        console.error(this.#outputRenderer.renderUsage());
      }
    }

    if (result.errorMessage !== undefined) {
      console.error(result.errorMessage);
    }

    if (result.validationIssues !== undefined && result.validationIssues.length > 0) {
      console.error(
        this.#outputRenderer.renderValidationIssues(
          result.configPath ?? "voloux.config.json",
          result.validationIssues,
        ),
      );
    }

    if (result.contrastFailures !== undefined && result.contrastFailures.length > 0) {
      for (const line of this.#outputRenderer.renderContrastFailures(result.contrastFailures)) {
        console.error(line);
      }
    }

    if (result.seedAdjustments !== undefined && result.seedAdjustments.length > 0) {
      for (const line of this.#outputRenderer.renderSeedAdjustments(result.seedAdjustments)) {
        console.warn(line);
      }
    }

    if (result.message !== undefined) {
      stdout.write(`${result.message}\n`);
    }
  }
}
