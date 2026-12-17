#!/usr/bin/env node
import process from "node:process";

const CLI_MODULE_SPECIFIER = "../dist/cli/index.js";

let cliRunner;
try {
  const cliModule = await import(CLI_MODULE_SPECIFIER);
  cliRunner = cliModule.ServerCliRunner;
} catch (error) {
  const isMissingBuild =
    error instanceof Error &&
    "code" in error &&
    error.code === "ERR_MODULE_NOT_FOUND" &&
    error.message.includes("dist/cli/index.js");
  if (isMissingBuild) {
    console.error(
      "@voloux/server has not been built yet. Run `pnpm --filter @voloux/server build` first.",
    );
  } else {
    console.error(
      `Failed to load @voloux/server CLI: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  process.exitCode = 1;
}

if (cliRunner !== undefined) {
  try {
    const result = await cliRunner.run(process.argv.slice(2));
    if (result.stdout.length > 0) {
      console.log(result.stdout);
    }
    if (result.stderr.length > 0) {
      console.error(result.stderr);
    }
    process.exitCode = result.exitCode;
  } catch (error) {
    console.error(
      `Unexpected error running voloux-server: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
