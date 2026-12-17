import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, mock } from "node:test";

import { CliOutputView, VolouxCliController } from "../../../dist/cli/index.js";

async function runVolouxCli(rawArgs: readonly string[]): Promise<number> {
  return new VolouxCliController(new CliOutputView()).run(rawArgs);
}

function writeBrandSeedConfig(path: string, contrast: string): void {
  writeFileSync(
    path,
    JSON.stringify({
      version: "1.0",
      preset: "frosted-acrylic",
      palette: { brand: "#FF6363", neutral: "#9E9EA9" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 14 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      color: { scheme: "dark", contrast, preserveBrandSeed: true },
    }),
    "utf8",
  );
}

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

  await it("reports unreadable, malformed, and invalid config files without throwing", async () => {
    const dir = mkdtempSync(join(tmpdir(), "voloux-cli-test-"));
    const errorSpy = mock.method(console, "error", () => {});
    const messages = (): string =>
      errorSpy.mock.calls.map((call) => String(call.arguments[0])).join("\n");
    try {
      const missingPath = join(dir, "missing.json");
      assert.equal(await runVolouxCli(["validate", missingPath]), 1);
      assert.ok(messages().includes(`Cannot read ${missingPath}`));

      const malformedPath = join(dir, "malformed.json");
      writeFileSync(malformedPath, "{ not json", "utf8");
      assert.equal(await runVolouxCli(["validate", malformedPath]), 1);
      assert.equal(await runVolouxCli(["compile", malformedPath]), 1);
      assert.equal(await runVolouxCli(["audit-contrast", malformedPath]), 1);
      assert.ok(messages().includes(`${malformedPath} is not valid JSON`));

      const invalidPath = join(dir, "invalid.json");
      writeFileSync(
        invalidPath,
        JSON.stringify({
          version: "1.0",
          preset: "elevated",
          palette: { brand: "blue", neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 10 },
          surface: { borderr: { width: 1 } },
        }),
        "utf8",
      );
      assert.equal(await runVolouxCli(["validate", invalidPath]), 1);
      assert.ok(messages().includes("/palette/brand"));
      assert.ok(messages().includes("/surface/borderr"));
      assert.ok(messages().includes('Did you mean "border"?'));

      assert.equal(await runVolouxCli(["unknown-command"]), 1);
      assert.ok(messages().includes("Usage: voloux-ui"));
    } finally {
      errorSpy.mock.restore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("refuses to overwrite an existing config or accept an unknown preset on init", async () => {
    const dir = mkdtempSync(join(tmpdir(), "voloux-cli-test-"));
    const errorSpy = mock.method(console, "error", () => {});
    try {
      const configPath = join(dir, "voloux.config.json");
      assert.equal(await runVolouxCli(["init", "--preset=terminal", "--out", configPath]), 0);
      const original = readFileSync(configPath, "utf8");
      assert.ok(original.includes('"preset": "terminal"'));

      assert.equal(await runVolouxCli(["init", "--preset", "soft", "--out", configPath]), 1);
      assert.equal(readFileSync(configPath, "utf8"), original);
      assert.ok(String(errorSpy.mock.calls.at(-1)?.arguments[0]).includes("already exists"));

      assert.equal(
        await runVolouxCli(["init", "--preset", "soft", "--out", configPath, "--force"]),
        0,
      );
      assert.ok(readFileSync(configPath, "utf8").includes('"preset": "soft"'));

      const otherPath = join(dir, "other.json");
      assert.equal(await runVolouxCli(["init", "--preset", "glassy", "--out", otherPath]), 1);
      assert.equal(existsSync(otherPath), false);
      assert.ok(
        String(errorSpy.mock.calls.at(-1)?.arguments[0]).includes('Unknown preset "glassy"'),
      );
    } finally {
      errorSpy.mock.restore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("notes a preserved brand color that the contrast mode had to shift", async () => {
    const dir = mkdtempSync(join(tmpdir(), "voloux-cli-test-"));
    const warnSpy = mock.method(console, "warn", () => {});
    const notes = (): string =>
      warnSpy.mock.calls.map((call) => String(call.arguments[0])).join("\n");
    try {
      // White on #FF6363 is readable under "standard" but not under "apca-strict", so the strict
      // config renders a darker red than the one configured. The audit still passes (the rendered
      // colors are accessible) but must say that the brand color changed, and how to keep it.
      const strictPath = join(dir, "strict.json");
      writeBrandSeedConfig(strictPath, "apca-strict");
      assert.equal(await runVolouxCli(["audit-contrast", strictPath]), 0);
      assert.ok(notes().includes("NOTE dark brand: configured #ff6363 renders as #"));
      assert.ok(notes().includes('Set color.contrast to "standard"'));

      warnSpy.mock.resetCalls();
      const standardPath = join(dir, "standard.json");
      writeBrandSeedConfig(standardPath, "standard");
      assert.equal(await runVolouxCli(["audit-contrast", standardPath]), 0);
      assert.equal(notes().includes("NOTE dark brand"), false);
    } finally {
      warnSpy.mock.restore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  await it("never treats a flag value as the config path", async () => {
    const dir = mkdtempSync(join(tmpdir(), "voloux-cli-test-"));
    try {
      const configPath = join(dir, "voloux.config.json");
      const outDir = join(dir, "generated");
      assert.equal(await runVolouxCli(["init", "--out", configPath]), 0);
      // The output directory precedes the config path; it used to be read as the config file.
      assert.equal(await runVolouxCli(["compile", "--out-dir", outDir, configPath]), 0);
      assert.equal(existsSync(join(outDir, "voloux.css")), true);
      assert.equal(existsSync(join(outDir, "voloux.tailwind.css")), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
