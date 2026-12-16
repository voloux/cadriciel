import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { cwd } from "node:process";

import { generateConfigJsonSchema } from "@voloux/ui/config";
import {
  compileTokens,
  emitNativeTokenModule,
  emitTailwindThemeCss,
  emitWebCss,
} from "@voloux/ui/tokens";

import { loadConfigFile } from "../utils/load-config-file.js";
import { parseCliArgs } from "../utils/parse-cli-args.js";

export async function runCompileCommand(args: readonly string[]): Promise<number> {
  const { positionals, values, switches } = parseCliArgs(args, ["--out-dir"]);
  const configPath = resolve(cwd(), positionals[0] ?? "voloux.config.json");
  const outDir = resolve(cwd(), values.get("--out-dir") ?? "voloux-generated");

  const config = await loadConfigFile(configPath);
  if (config === null) {
    return 1;
  }

  const tokens = compileTokens(config);
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "voloux.css"), emitWebCss(tokens), "utf8");
  await writeFile(join(outDir, "voloux.tokens.native.ts"), emitNativeTokenModule(tokens), "utf8");
  await writeFile(
    join(outDir, "voloux.schema.json"),
    `${JSON.stringify(generateConfigJsonSchema(), null, 2)}\n`,
    "utf8",
  );
  if (switches.has("--tailwind")) {
    await writeFile(join(outDir, "voloux.tailwind.css"), emitTailwindThemeCss(tokens), "utf8");
  }
  return 0;
}
