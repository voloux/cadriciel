import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { runVolouxCli } from "../dist/cli/index.js";

await describe("@voloux/ui/cli", async () => {
  await it("runs init, validate, compile, and audit-contrast end-to-end", async () => {
    const dir = mkdtempSync(join(tmpdir(), "voloux-cli-test-"));
    try {
      const configPath = join(dir, "voloux.config.json");
      const outDir = join(dir, "generated");

      assert.equal(
        await runVolouxCli(["init", "--preset", "liquid-glass", "--out", configPath]),
        0,
      );
      assert.equal(existsSync(configPath), true);
      assert.equal(await runVolouxCli(["validate", configPath]), 0);
      assert.equal(
        await runVolouxCli(["compile", configPath, "--out-dir", outDir, "--tailwind"]),
        0,
      );
      assert.equal(existsSync(join(outDir, "voloux.css")), true);
      assert.equal(existsSync(join(outDir, "voloux.tokens.native.ts")), true);
      assert.equal(existsSync(join(outDir, "voloux.schema.json")), true);
      assert.equal(existsSync(join(outDir, "voloux.tailwind.css")), true);
      assert.ok(readFileSync(join(outDir, "voloux.css"), "utf8").includes("@layer voloux"));
      assert.equal(await runVolouxCli(["audit-contrast", configPath]), 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
