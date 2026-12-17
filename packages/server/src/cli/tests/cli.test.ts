import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve as resolvePath } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { ServerCliRunner } from "../../../dist/cli/index.js";
import { PqcRuntimeInspector } from "../../../dist/crypto/index.js";

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const BIN_PATH = resolvePath(CURRENT_DIR, "../../../bin/voloux-server.mjs");

async function runBin(
  args: readonly string[],
): Promise<{ readonly exitCode: number; readonly stdout: string; readonly stderr: string }> {
  return new Promise((resolve) => {
    execFile(process.execPath, [BIN_PATH, ...args], (error, stdout, stderr) => {
      let exitCode = 0;
      if (error !== null) {
        exitCode = typeof error.code === "number" ? error.code : 1;
      }
      resolve({ exitCode, stdout, stderr });
    });
  });
}

void describe("CLI Module", () => {
  void describe("ServerCliRunner", () => {
    void it("handles --help/-h, --version/-v, and rejects unknown commands/flags with exit 2", async () => {
      for (const flag of ["--help", "-h", "help"]) {
        // oxlint-disable-next-line no-await-in-loop
        const res = await ServerCliRunner.run([flag]);
        assert.equal(res.exitCode, 0);
        assert.equal(res.stdout.includes("voloux-server CLI"), true);
        assert.equal(res.stderr, "");
      }

      const verDefault = await ServerCliRunner.run(["--version"]);
      assert.equal(verDefault.exitCode, 0);
      assert.equal(verDefault.stdout, "0.1.0");

      const verCustom = await ServerCliRunner.run(["-v"], { version: "2.4.0" });
      assert.equal(verCustom.exitCode, 0);
      assert.equal(verCustom.stdout, "2.4.0");

      const unknownCmd = await ServerCliRunner.run(["deploy", "prod"]);
      assert.equal(unknownCmd.exitCode, 2);
      assert.equal(unknownCmd.stderr.includes("Unknown command"), true);

      const unknownFlag = await ServerCliRunner.run(["audit", "runtime", "--bogus"]);
      assert.equal(unknownFlag.exitCode, 2);
      assert.equal(unknownFlag.stderr.includes('Unknown flag: "--bogus"'), true);

      const wrongFlag = await ServerCliRunner.run(["audit", "boundaries", "--strict"]);
      assert.equal(wrongFlag.exitCode, 2);
      assert.equal(wrongFlag.stderr.includes('only supported for "audit runtime"'), true);

      const badMaxSites = await ServerCliRunner.run(["audit", "native", "--max-sites", "-1"]);
      assert.equal(badMaxSites.exitCode, 2);
    });

    void it("runs audit boundaries (pass, violations, ENOENT, --format text, --exclude) and audit native (--max-sites)", async () => {
      const workDir = await mkdtemp(join(tmpdir(), "voloux-cli-test-"));
      try {
        const cleanSrc = join(workDir, "clean-src");
        await mkdir(join(cleanSrc, "domain"), { recursive: true });
        await writeFile(
          join(cleanSrc, "domain", "order.ts"),
          'export const orderId = "ord-1";\n',
          "utf8",
        );

        const dirtySrc = join(workDir, "dirty-src");
        await mkdir(join(dirtySrc, "domain", "legacy"), { recursive: true });
        await mkdir(join(dirtySrc, "crypto"), { recursive: true });
        await writeFile(
          join(dirtySrc, "domain", "legacy", "bad.ts"),
          'import fs from "node:fs";\nexport const x = fs;\n',
          "utf8",
        );
        await writeFile(
          join(dirtySrc, "crypto", "kms.ts"),
          [
            'export const a = kms.withNative({ vendor: "aws-kms" });',
            'export const b = kms.withNative({ vendor: "gcp-kms" });',
          ].join("\n"),
          "utf8",
        );

        // 1. audit boundaries pass -> exit 0
        const passRes = await ServerCliRunner.run(["audit", "boundaries", "clean-src"], {
          cwd: workDir,
        });
        assert.equal(passRes.exitCode, 0);
        const passParsed: unknown = JSON.parse(passRes.stdout);
        assert.ok(
          typeof passParsed === "object" &&
            passParsed !== null &&
            "passed" in passParsed &&
            passParsed.passed === true,
        );

        // 2. audit boundaries violations -> exit 1 + --format text
        const failRes = await ServerCliRunner.run(
          ["audit", "boundaries", "dirty-src", "--format", "text"],
          { cwd: workDir },
        );
        assert.equal(failRes.exitCode, 1);
        assert.equal(failRes.stdout.includes("Architecture boundary audit failed"), true);
        assert.equal(failRes.stderr.includes("violations detected"), true);

        // 3. audit boundaries --exclude skips legacy dir -> exit 0
        const excludedRes = await ServerCliRunner.run(
          ["audit", "boundaries", "dirty-src", "--exclude", "legacy", "--format=text"],
          { cwd: workDir },
        );
        assert.equal(excludedRes.exitCode, 0);
        assert.equal(excludedRes.stdout.includes("0 violations"), true);

        // 4. audit boundaries missing directory -> exit 1 cleanly with ENOENT
        const missingRes = await ServerCliRunner.run(["audit", "boundaries", "does-not-exist"], {
          cwd: workDir,
        });
        assert.equal(missingRes.exitCode, 1);
        assert.equal(missingRes.stderr.includes("ENOENT"), true);

        // 5. audit native --max-sites pass & fail
        const nativePass = await ServerCliRunner.run(
          ["audit", "native", "dirty-src", "--max-sites", "2", "--format", "text"],
          { cwd: workDir },
        );
        assert.equal(nativePass.exitCode, 0);
        assert.equal(nativePass.stdout.includes("2 call site(s)"), true);

        const nativeFail = await ServerCliRunner.run(
          ["audit", "native", "dirty-src", "--max-sites=1"],
          { cwd: workDir },
        );
        assert.equal(nativeFail.exitCode, 1);
        assert.equal(nativeFail.stderr.includes("exceed --max-sites limit (1)"), true);
      } finally {
        await rm(workDir, { recursive: true, force: true });
      }
    });

    void it("runs audit runtime in JSON, text, and --strict modes", async () => {
      const jsonRes = await ServerCliRunner.run(["audit", "runtime"]);
      assert.equal(jsonRes.exitCode, 0);
      const parsed: unknown = JSON.parse(jsonRes.stdout);
      assert.ok(typeof parsed === "object" && parsed !== null && "nodeVersion" in parsed);

      const textRes = await ServerCliRunner.run(["audit", "runtime", "--format", "text"]);
      assert.equal(textRes.exitCode, 0);
      assert.equal(textRes.stdout.includes("Node.js:"), true);
      assert.equal(textRes.stdout.includes("OpenSSL:"), true);

      const inspected = PqcRuntimeInspector.inspect();
      const strictExpectedOk =
        inspected.meetsNode24Floor && inspected.meetsOpenSslFloor && !inspected.shimRequired;
      const strictRes = await ServerCliRunner.run(["audit", "runtime", "--strict"]);
      assert.equal(strictRes.exitCode, strictExpectedOk ? 0 : 1);
      if (!strictExpectedOk) {
        assert.equal(strictRes.stderr.includes("Strict PQC runtime audit failed"), true);
      }
    });
  });

  void describe("bin/voloux-server.mjs subprocess smoke test", () => {
    void it("exits 0 on help and exits 2 on unknown command", async () => {
      const helpProc = await runBin(["help"]);
      assert.equal(helpProc.exitCode, 0);
      assert.equal(helpProc.stdout.includes("voloux-server CLI"), true);

      const badProc = await runBin(["nonexistent-command"]);
      assert.equal(badProc.exitCode, 2);
      assert.equal(badProc.stderr.includes("Unknown command"), true);
    });
  });
});
