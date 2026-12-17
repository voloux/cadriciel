#!/usr/bin/env node
import { argv, exit } from "node:process";

try {
  const { CliUsageView, QualityCliController } = await import("../dist/cli/index.js");
  const controller = new QualityCliController(new CliUsageView());
  exit(controller.run(argv.slice(2)));
} catch (error) {
  if (error instanceof Error && "code" in error && error.code === "ERR_MODULE_NOT_FOUND") {
    console.error(
      "@voloux/quality has not been built yet. Run `pnpm --filter @voloux/quality build` first.",
    );
    exit(1);
  }
  throw error;
}
