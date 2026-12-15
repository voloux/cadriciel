import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { cwd } from "node:process";

import { generateConfigJsonSchema, validateConfig } from "@voloux/ui/config";
import {
  compileTokens,
  emitNativeTokenModule,
  emitTailwindThemeCss,
  emitWebCss,
} from "@voloux/ui/tokens";

export async function runCompileCommand(args: readonly string[]): Promise<number> {
  const outDirFlag = args.indexOf("--out-dir");
  const includeTailwind = args.includes("--tailwind");
  const positional = args.find((arg) => !arg.startsWith("--"));
  const configPath = resolve(cwd(), positional ?? "voloux.config.json");
  const outDir = resolve(
    cwd(),
    (outDirFlag !== -1 ? args[outDirFlag + 1] : undefined) ?? "voloux-generated",
  );

  const raw = await readFile(configPath, "utf8");
  const parsed: unknown = JSON.parse(raw);
  const validation = validateConfig(parsed);
  if (!validation.ok) {
    for (const issue of validation.issues) {
      console.error(`${issue.path}: ${issue.message}`);
    }
    return 1;
  }

  const tokens = compileTokens(validation.config);
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "voloux.css"), emitWebCss(tokens), "utf8");
  await writeFile(join(outDir, "voloux.tokens.native.ts"), emitNativeTokenModule(tokens), "utf8");
  await writeFile(
    join(outDir, "voloux.schema.json"),
    `${JSON.stringify(generateConfigJsonSchema(), null, 2)}\n`,
    "utf8",
  );
  if (includeTailwind) {
    await writeFile(join(outDir, "voloux.tailwind.css"), emitTailwindThemeCss(tokens), "utf8");
  }
  return 0;
}
