import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { cwd } from "node:process";

import { validateConfig } from "@voloux/ui/config";

export async function runValidateCommand(args: readonly string[]): Promise<number> {
  const target = resolve(cwd(), args[0] ?? "voloux.config.json");
  const raw = await readFile(target, "utf8");
  const parsed: unknown = JSON.parse(raw);
  const result = validateConfig(parsed);
  if (!result.ok) {
    for (const issue of result.issues) {
      console.error(`${issue.path}: ${issue.message}`);
    }
    return 1;
  }
  return 0;
}
