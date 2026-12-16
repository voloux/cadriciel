import { resolve } from "node:path";
import { cwd } from "node:process";

import { loadConfigFile } from "../utils/load-config-file.js";
import { parseCliArgs } from "../utils/parse-cli-args.js";

export async function runValidateCommand(args: readonly string[]): Promise<number> {
  const { positionals } = parseCliArgs(args, []);
  const config = await loadConfigFile(resolve(cwd(), positionals[0] ?? "voloux.config.json"));
  return config === null ? 1 : 0;
}
