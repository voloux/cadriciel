import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { delimiter, dirname, resolve } from "node:path";
import { env, execPath, stdout } from "node:process";
import { fileURLToPath } from "node:url";

import { CliArgsModel } from "../models/cli_args_model.js";

import type { CliUsageRenderer } from "../types/cli_usage_renderer.js";

export class StyleCliController {
  readonly #require = createRequire(import.meta.url);
  readonly #localBinDir: string;
  readonly #usageRenderer: CliUsageRenderer;

  constructor(usageRenderer: CliUsageRenderer) {
    const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
    this.#localBinDir = resolve(packageRoot, "node_modules", ".bin");
    this.#usageRenderer = usageRenderer;
  }

  run(rawArgs: readonly string[]): number {
    const argsModel = new CliArgsModel(rawArgs);

    if (argsModel.isHelpRequest()) {
      stdout.write(`${this.#usageRenderer.render()}\n`);
      return 0;
    }

    switch (argsModel.command) {
      case "check": {
        const parsed = argsModel.parseCombinedArgs("check");
        if (!parsed.ok) {
          console.error(parsed.message);
          return 1;
        }
        const formatStatus = this.#runTool("oxfmt", ["--check", ...parsed.targets]);
        const lintArgs = parsed.typeCheck ? ["--type-check", ...parsed.targets] : parsed.targets;
        const lintStatus = this.#runTool("oxlint", lintArgs);
        return formatStatus !== 0 || lintStatus !== 0 ? 1 : 0;
      }
      case "fix": {
        const parsed = argsModel.parseCombinedArgs("fix");
        if (!parsed.ok) {
          console.error(parsed.message);
          return 1;
        }
        const lintStatus = this.#runTool("oxlint", ["--fix", ...parsed.targets]);
        const formatStatus = this.#runTool("oxfmt", ["--write", ...parsed.targets]);
        return lintStatus !== 0 || formatStatus !== 0 ? 1 : 0;
      }
      case "lint": {
        return this.#runTool("oxlint", argsModel.rest);
      }
      case "format": {
        return this.#runTool("oxfmt", argsModel.rest);
      }
      default: {
        console.error(`Unknown command: "${argsModel.command ?? ""}"`);
        stdout.write(`${this.#usageRenderer.render()}\n`);
        return 1;
      }
    }
  }

  #buildToolEnv(): NodeJS.ProcessEnv {
    const existingPath = env.PATH;
    const nextPath =
      existingPath !== undefined && existingPath.length > 0
        ? `${this.#localBinDir}${delimiter}${existingPath}`
        : this.#localBinDir;

    return { ...env, PATH: nextPath };
  }

  #resolveToolBinary(packageName: "oxlint" | "oxfmt"): string {
    const pkgJsonPath = this.#require.resolve(`${packageName}/package.json`);
    return resolve(dirname(pkgJsonPath), "bin", packageName);
  }

  #runTool(packageName: "oxlint" | "oxfmt", args: readonly string[]): number {
    const binaryPath = this.#resolveToolBinary(packageName);
    const result = spawnSync(execPath, [binaryPath, ...args], {
      stdio: "inherit",
      env: this.#buildToolEnv(),
    });

    if (result.error !== undefined) {
      console.error(`Failed to execute ${packageName}: ${result.error.message}`);
      return 1;
    }

    if (result.signal !== null) {
      console.error(`Process ${packageName} terminated by signal ${result.signal}`);
      return 1;
    }

    return result.status ?? 1;
  }
}
