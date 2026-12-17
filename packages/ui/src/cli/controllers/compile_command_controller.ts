import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { ConfigController } from "@voloux/ui/config";
import {
  NativeTokenModuleView,
  TailwindThemeCssView,
  TokenCompilerController,
  WebCssView,
} from "@voloux/ui/tokens";

import { ConfigFileLoader } from "../utils/config_file_loader.js";
import { BaseCliCommandController } from "./base_cli_command_controller.js";

import type { CliCommandResult } from "../types/cli_command_result.js";

export class CompileCommandController extends BaseCliCommandController {
  readonly name = "compile";

  readonly valueFlags: readonly string[] = ["--out-dir"];

  async execute(args: readonly string[]): Promise<CliCommandResult> {
    const { positionals, values, switches } = this.parseArgs(args);
    const configPath = this.resolvePath(positionals[0], "voloux.config.json");
    const outDir = this.resolvePath(values.get("--out-dir"), "voloux-generated");

    const loaded = await ConfigFileLoader.load(configPath, this.name);
    if (!loaded.ok) {
      return loaded.result;
    }

    const tokens = TokenCompilerController.compile(loaded.config);
    const webCssView = new WebCssView();
    const nativeTokenView = new NativeTokenModuleView();

    await mkdir(outDir, { recursive: true });
    await writeFile(join(outDir, "voloux.css"), webCssView.render(tokens), "utf8");
    await writeFile(
      join(outDir, "voloux.tokens.native.ts"),
      nativeTokenView.render(tokens),
      "utf8",
    );
    await writeFile(
      join(outDir, "voloux.schema.json"),
      `${JSON.stringify(ConfigController.generateJsonSchema(), null, 2)}\n`,
      "utf8",
    );
    if (switches.has("--tailwind")) {
      const tailwindCssView = new TailwindThemeCssView();
      await writeFile(join(outDir, "voloux.tailwind.css"), tailwindCssView.render(tokens), "utf8");
    }

    return { exitCode: 0, command: this.name, configPath };
  }
}
