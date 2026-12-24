import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DevDiagnosticsController } from "../../../../dist/core/diagnostics/index.js";

function captureWarnings(fn: () => void): readonly string[] {
  const warnings: string[] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]): void => {
    warnings.push(args.map(String).join(" "));
  };
  try {
    fn();
  } finally {
    console.warn = originalWarn;
  }
  return warnings;
}

await describe("@voloux/ui/core/diagnostics", async () => {
  await it("emits deduplicated diagnostics for controlled switches, a11y, nesting, and unsafe URLs", () => {
    DevDiagnosticsController.resetForTests();

    const warnings = captureWarnings(() => {
      DevDiagnosticsController.warnControlledSwitch("Input", "value", false, false);
      DevDiagnosticsController.warnControlledSwitch("Input", "value", false, true);
      DevDiagnosticsController.warnControlledSwitch("Input", "value", false, true);
      DevDiagnosticsController.warnMissingAccessibleName("IconButton", "no label");
      DevDiagnosticsController.warnNestedInteractive("Card", "button");
      DevDiagnosticsController.warnUnstableVirtualRenderer("List", "renderItem");
      DevDiagnosticsController.warnContradictoryProps("Modal", "modal and nonModal");
      DevDiagnosticsController.warnBlockedUrl("Link", ["javascript", "alert(1)"].join(":"));
    });

    assert.equal(warnings.length, 6);
    assert.ok((warnings[0] ?? "").includes('switched "value" from uncontrolled to controlled'));
    assert.ok((warnings[1] ?? "").includes("missing an accessible name"));
    assert.ok((warnings[2] ?? "").includes("Nested interactive element <button>"));
    assert.ok((warnings[3] ?? "").includes('received a new "renderItem" function identity'));
    assert.ok((warnings[4] ?? "").includes("received contradictory props"));
    assert.ok((warnings[5] ?? "").includes("blocked an unsafe URL scheme"));
  });

  await it("suppresses warnings when disabled and restores emission after resetForTests", () => {
    DevDiagnosticsController.resetForTests();
    DevDiagnosticsController.setEnabled(false);
    assert.equal(DevDiagnosticsController.isDev(), false);

    const muted = captureWarnings(() => {
      DevDiagnosticsController.warnBlockedUrl("Link", ["javascript", "void(0)"].join(":"));
    });
    assert.equal(muted.length, 0);

    DevDiagnosticsController.resetForTests();
    assert.equal(DevDiagnosticsController.isDev(), true);
    const resumed = captureWarnings(() => {
      DevDiagnosticsController.warnBlockedUrl("Link", ["javascript", "void(0)"].join(":"));
    });
    assert.equal(resumed.length, 1);
  });

  await it("stays quiet when either the application or its configuration turns it off", () => {
    DevDiagnosticsController.resetForTests();
    DevDiagnosticsController.applyConfig(false);
    assert.equal(DevDiagnosticsController.isDev(), false);
    DevDiagnosticsController.applyConfig(true);
    assert.equal(DevDiagnosticsController.isDev(), true);
    DevDiagnosticsController.setEnabled(false);
    DevDiagnosticsController.applyConfig(true);
    assert.equal(DevDiagnosticsController.isDev(), false);
    DevDiagnosticsController.resetForTests();
  });
});
