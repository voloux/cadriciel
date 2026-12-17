#!/usr/bin/env node
import { argv, exit } from "node:process";

try {
  const { AgentsCliRunner } = await import("../dist/cli/index.js");
  const result = await AgentsCliRunner.run(argv.slice(2));
  if (result.stdout.length > 0) {
    console.log(result.stdout);
  }
  if (result.stderr.length > 0) {
    console.error(result.stderr);
  }
  exit(result.exitCode);
} catch (error) {
  if (error instanceof Error && "code" in error && error.code === "ERR_MODULE_NOT_FOUND") {
    console.error(
      "@voloux/agents has not been built yet. Run `pnpm --filter @voloux/agents build` first.",
    );
    exit(1);
  }
  throw error;
}
