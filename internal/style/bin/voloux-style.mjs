#!/usr/bin/env node
import { exit } from "node:process";

try {
  await import("../dist/cli.js");
} catch (error) {
  if (error instanceof Error && "code" in error && error.code === "ERR_MODULE_NOT_FOUND") {
    console.error(
      "@voloux/style has not been built yet. Run `pnpm --filter @voloux/style build` first.",
    );
    exit(1);
  }
  throw error;
}
