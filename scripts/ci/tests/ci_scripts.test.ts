/* oxlint-disable import/no-nodejs-modules */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { AffectedTestRunner } from "../affected_test_runner.ts";
import { AffectedTestSelector } from "../affected_test_selector.ts";
import { BetaPackageCleaner } from "../beta_package_cleaner.ts";
import { ChangeDetector } from "../change_detector.ts";
import { PackagePublisher } from "../package_publisher.ts";

await describe("CI orchestration scripts", async () => {
  await it("scopes PR and Draft builds and quality checks strictly to changed projects and dependencies", () => {
    const detector = new ChangeDetector();

    const uiPr = detector.detect({
      eventName: "pull_request",
      isDraft: false,
      changedFiles: [
        { status: "M", path: "packages/ui/src/components/button/components/Button.tsx" },
      ],
    });
    assert.equal(uiPr.isMain, false);
    assert.equal(uiPr.isDraft, false);
    assert.equal(uiPr.runAllBuilds, false);
    assert.equal(uiPr.runAllQuality, false);
    assert.deepEqual(uiPr.qualityTargets, ["packages/ui"]);
    assert.deepEqual(uiPr.buildFilters, ["--filter=@voloux/ui..."]);
    assert.deepEqual(
      uiPr.changedPublishable.map((pkg) => pkg.name),
      ["@voloux/ui"],
    );

    const draftPr = detector.detect({
      eventName: "pull_request",
      isDraft: true,
      changedFiles: [
        { status: "M", path: "packages/ui/src/components/badge/components/Badge.tsx" },
      ],
    });
    assert.equal(draftPr.isDraft, true);
    assert.deepEqual(draftPr.qualityTargets, ["packages/ui"]);
    assert.deepEqual(draftPr.buildFilters, ["--filter=@voloux/ui..."]);
    assert.deepEqual(
      draftPr.changedPublishable.map((pkg) => pkg.name),
      ["@voloux/ui"],
    );

    const mainMerge = detector.detect({
      eventName: "push",
      isDraft: false,
      changedFiles: [
        { status: "M", path: "packages/ui/src/components/badge/components/Badge.tsx" },
      ],
    });
    assert.equal(mainMerge.isMain, true);
    assert.equal(mainMerge.runAllBuilds, true);
    assert.equal(mainMerge.runAllQuality, true);
    assert.deepEqual(mainMerge.qualityTargets, ["."]);
    assert.deepEqual(mainMerge.buildFilters, []);

    const rootLockPr = detector.detect({
      eventName: "pull_request",
      isDraft: false,
      changedFiles: [{ status: "M", path: "pnpm-lock.yaml" }],
    });
    assert.equal(rootLockPr.runAllBuilds, true);
    assert.equal(rootLockPr.runAllQuality, true);

    const docsOnlyPr = detector.detect({
      eventName: "pull_request",
      isDraft: false,
      changedFiles: [{ status: "M", path: "README.md" }],
    });
    assert.equal(docsOnlyPr.runAllBuilds, false);
    assert.equal(docsOnlyPr.runAllQuality, false);
    assert.deepEqual(docsOnlyPr.formatTargets, ["README.md"]);
    assert.deepEqual(docsOnlyPr.lintTargets, []);
    assert.deepEqual(docsOnlyPr.buildFilters, []);

    const ciScriptPr = detector.detect({
      eventName: "pull_request",
      isDraft: false,
      changedFiles: [{ status: "M", path: "scripts/ci/change_detector.ts" }],
    });
    assert.equal(ciScriptPr.rootConfigChanged, true);
    assert.equal(ciScriptPr.runAllBuilds, true);
    assert.equal(ciScriptPr.runAllQuality, true);
  });

  await it("selects all tests when the list of changed files is too long for a variable", () => {
    const detector = new ChangeDetector();
    const directory = mkdtempSync(join(tmpdir(), "voloux-ci-"));
    const readOutputs = (count: number): ReadonlyMap<string, string> => {
      const outputPath = join(directory, `output-${String(count)}`);
      const changedFiles = Array.from({ length: count }, (_entry, index) => ({
        path: `packages/ui/src/components/button/components/Button${String(index)}.tsx`,
        status: "M",
      }));
      const result = detector.detect({ changedFiles, eventName: "pull_request" });
      ChangeDetector.writeGithubOutputs(outputPath, result);
      const lines = readFileSync(outputPath, "utf8").trim().split("\n");
      return new Map(
        lines.map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
      );
    };
    try {
      const short = readOutputs(2);
      assert.equal(short.get("diff_unavailable"), "false");
      assert.match(short.get("changed_files_json") ?? "", /Button1\.tsx/u);

      const long = readOutputs(2000);
      assert.equal(long.get("diff_unavailable"), "true");
      assert.equal(long.get("changed_files_json"), "[]");
      assert.equal(long.get("has_build_targets"), "true");
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  await it("selects only affected elements and interacting wider system tests via symbol-aware graph", () => {
    const selector = new AffectedTestSelector();

    const draftPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: true,
      changedFiles: [
        { status: "M", path: "packages/ui/src/components/button/components/Button.tsx" },
      ],
    });
    assert.equal(draftPlan.skippedForDraft, true);
    assert.equal(draftPlan.totalTests, 0);

    const buttonPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [
        { status: "M", path: "packages/ui/src/components/button/components/Button.tsx" },
      ],
    });
    assert.equal(buttonPlan.projects.length, 1);
    const uiButton = buttonPlan.projects[0];
    assert.ok(uiButton !== undefined);
    assert.ok(uiButton.elementTests.includes("src/components/button/tests/button.test.ts"));
    assert.ok(uiButton.elementTests.includes("src/components/popover/tests/popover.test.ts"));
    assert.ok(
      uiButton.elementTests.includes("src/components/collapsible/tests/collapsible.test.ts"),
    );
    assert.ok(uiButton.elementTests.includes("src/components/hover-card/tests/hover_card.test.ts"));
    assert.ok(uiButton.systemTests.includes("tests/uniformity_matrix.test.ts"));
    assert.ok(uiButton.systemTests.includes("tests/electron_compatibility.test.ts"));
    assert.equal(
      uiButton.elementTests.includes("src/components/calendar/tests/calendar.test.ts"),
      false,
    );
    assert.equal(
      uiButton.elementTests.includes("src/components/audio-player/tests/audio_player.test.ts"),
      false,
    );
    assert.ok(
      uiButton.allTests.length < 40,
      `Expected tightly scoped blast radius for Button.tsx, got ${String(uiButton.allTests.length)} tests`,
    );

    const resolverPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [
        {
          status: "M",
          path: "packages/ui/src/components/button/styles/button_metrics_style_resolver.ts",
        },
      ],
    });
    const uiResolver = resolverPlan.projects[0];
    assert.ok(uiResolver !== undefined);
    assert.ok(
      uiResolver.elementTests.includes("src/components/split-button/tests/split_button.test.ts"),
    );
    assert.ok(
      uiResolver.elementTests.includes("src/components/alert-dialog/tests/alert_dialog.test.ts"),
    );
    assert.ok(
      uiResolver.elementTests.includes("src/components/copy-button/tests/copy_button.test.ts"),
    );
    assert.ok(
      uiResolver.elementTests.includes("src/components/toggle-button/tests/toggle_button.test.ts"),
    );

    const cliPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [{ status: "M", path: "packages/ui/src/cli/controllers/cli_controller.ts" }],
    });
    const uiCli = cliPlan.projects[0];
    assert.ok(uiCli !== undefined);
    assert.deepEqual(uiCli.allTests, ["src/cli/tests/cli.test.ts"]);

    const readmePlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [{ status: "M", path: "packages/ui/src/components/badge/README.md" }],
    });
    const uiReadme = readmePlan.projects[0];
    assert.ok(uiReadme !== undefined);
    assert.deepEqual(uiReadme.allTests, ["tests/package_completeness.test.ts"]);

    const singleTestPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [{ status: "M", path: "packages/ui/src/components/badge/tests/badge.test.ts" }],
    });
    const uiSingle = singleTestPlan.projects[0];
    assert.ok(uiSingle !== undefined);
    assert.deepEqual(uiSingle.allTests, ["src/components/badge/tests/badge.test.ts"]);
  });

  await it("formats SemVer beta versions with PR and short hash, dist-tags, and matches cleanup versions", () => {
    assert.equal(
      PackagePublisher.formatBetaVersion("0.1.0", 42, "859f323abcdef0123456789"),
      "0.1.0-beta.pr42.859f323",
    );
    assert.equal(
      PackagePublisher.formatBetaVersion("1.2.3-rc.1", "7", "ABCDEF123456"),
      "1.2.3-beta.pr7.abcdef1",
    );
    assert.equal(PackagePublisher.formatBetaDistTag(42), "beta-pr-42");

    assert.deepEqual(
      BetaPackageCleaner.extractPrNumbersFromText(
        "feat(ui): polish overlays (#42)\nMerge pull request #19 from voloux/ci",
      ),
      [19, 42],
    );
    assert.deepEqual(
      BetaPackageCleaner.matchBetaVersionsForPrs(
        ["0.1.0", "0.1.0-beta.pr42.859f323", "0.1.0-beta.pr42.999aaaa", "0.1.0-beta.pr100.111bbbb"],
        [42],
      ),
      ["0.1.0-beta.pr42.859f323", "0.1.0-beta.pr42.999aaaa"],
    );
    assert.equal(
      BetaPackageCleaner.isUnpublishPolicyRejection("npm error code E405 72 hours elapsed"),
      true,
    );
  });

  await it("scopes @voloux/server changes, bin entrypoints, barrel edits, and stops immediately on first failing test file", () => {
    const detector = new ChangeDetector();

    const serverPr = detector.detect({
      eventName: "pull_request",
      isDraft: false,
      changedFiles: [
        { status: "M", path: "packages/server/src/crypto/envelope/envelope_cipher.ts" },
      ],
    });
    assert.equal(serverPr.runAllBuilds, false);
    assert.equal(serverPr.runAllQuality, false);
    assert.deepEqual(serverPr.qualityTargets, ["packages/server"]);
    assert.deepEqual(serverPr.buildFilters, ["--filter=@voloux/server..."]);
    assert.deepEqual(
      serverPr.changedPublishable.map((pkg) => pkg.name),
      ["@voloux/server"],
    );

    const serverDraft = detector.detect({
      eventName: "pull_request",
      isDraft: true,
      changedFiles: [
        { status: "M", path: "packages/server/src/crypto/envelope/envelope_cipher.ts" },
      ],
    });
    assert.equal(serverDraft.isDraft, true);
    assert.deepEqual(serverDraft.qualityTargets, ["packages/server"]);
    assert.deepEqual(serverDraft.buildFilters, ["--filter=@voloux/server..."]);
    assert.deepEqual(
      serverDraft.changedPublishable.map((pkg) => pkg.name),
      ["@voloux/server"],
    );

    const selector = new AffectedTestSelector();

    const draftServerPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: true,
      changedFiles: [
        { status: "M", path: "packages/server/src/crypto/envelope/envelope_cipher.ts" },
      ],
    });
    assert.equal(draftServerPlan.skippedForDraft, true);
    assert.equal(draftServerPlan.totalTests, 0);

    const cliPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [
        { status: "M", path: "packages/server/src/cli/cli-commands/server_cli_runner.ts" },
      ],
    });
    const serverCli = cliPlan.projects[0];
    assert.ok(serverCli !== undefined);
    assert.deepEqual(serverCli.elementTests, ["src/cli/tests/cli.test.ts"]);
    assert.deepEqual(serverCli.systemTests, []);

    const binPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [{ status: "M", path: "packages/server/bin/voloux-server.mjs" }],
    });
    const serverBin = binPlan.projects[0];
    assert.ok(serverBin !== undefined);
    assert.deepEqual(serverBin.allTests, ["src/cli/tests/cli.test.ts"]);

    const rpcPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [
        {
          status: "M",
          path: "packages/server/src/rpc-client/runtime/transport/web_fetch_rpc_transport.ts",
        },
      ],
    });
    const serverRpc = rpcPlan.projects[0];
    assert.ok(serverRpc !== undefined);
    assert.deepEqual(serverRpc.elementTests, [
      "src/conformance/tests/conformance.test.ts",
      "src/rpc-client/tests/rpc_client.test.ts",
    ]);
    assert.deepEqual(serverRpc.systemTests, [
      "tests/adapter_conformance_system.test.ts",
      "tests/rpc_platform_end_to_end.test.ts",
    ]);
    assert.equal(serverRpc.systemTests.includes("tests/six_layer_end_to_end.test.ts"), false);

    const barrelPlan = selector.selectForWorkspace({
      isMain: false,
      isDraft: false,
      changedFiles: [{ status: "M", path: "packages/server/src/index.ts" }],
    });
    const serverBarrel = barrelPlan.projects[0];
    assert.ok(serverBarrel !== undefined);
    assert.ok(serverBarrel.systemTests.includes("tests/six_layer_end_to_end.test.ts"));
    assert.ok(serverBarrel.systemTests.includes("tests/rpc_platform_end_to_end.test.ts"));
    assert.ok(serverBarrel.systemTests.includes("tests/adapter_conformance_system.test.ts"));
    assert.ok(serverBarrel.systemTests.includes("tests/type_inference.test.ts"));

    const tempRoot = mkdtempSync(join(tmpdir(), "voloux-ci-failfast-"));
    try {
      const projectDir = join(tempRoot, "pkg");
      mkdirSync(projectDir, { recursive: true });
      const sentinelPath = join(projectDir, "ran-second.marker");
      writeFileSync(
        join(projectDir, "first.test.mjs"),
        'import test from "node:test"; import assert from "node:assert/strict"; test("fail", () => { assert.equal(1, 2); });\n',
        "utf8",
      );
      writeFileSync(
        join(projectDir, "second.test.mjs"),
        `import test from "node:test"; import { writeFileSync } from "node:fs"; test("second", () => { writeFileSync(${JSON.stringify(sentinelPath)}, "ran"); });\n`,
        "utf8",
      );

      const runner = new AffectedTestRunner(tempRoot);
      const exitCode = runner.runPlan({
        skippedForDraft: false,
        projects: [
          {
            projectDir: "pkg",
            projectName: "@voloux/failfast-fixture",
            elementTests: ["first.test.mjs"],
            systemTests: ["second.test.mjs"],
            allTests: ["first.test.mjs", "second.test.mjs"],
          },
        ],
      });
      assert.notEqual(exitCode, 0);
      assert.equal(existsSync(sentinelPath), false);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
