import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { SplitPane } from "../../../../dist/components/split-pane/index.js";

await describe("SplitPane", async () => {
  await it("renders two panes separated by an accessible keyboard-resizable separator", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(SplitPane, {
          initialRatio: 0.5,
          minRatio: 0.2,
          maxRatio: 0.8,
          step: 0.1,
          primary: createElement("div", null, "Left"),
          secondary: createElement("div", null, "Right"),
          testId: "workspace-split",
        }),
      ),
    );

    try {
      const handle = view.getByRole("separator");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");
      assert.equal(handle.getAttribute("aria-valuemin"), "20");
      assert.equal(handle.getAttribute("aria-valuemax"), "80");

      dispatchKey(handle, "ArrowRight");
      assert.equal(handle.getAttribute("aria-valuenow"), "60");

      dispatchKey(handle, "ArrowLeft");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");
    } finally {
      view.unmount();
    }
  });

  await it("toggles collapse with Enter when collapsible and resets on double click", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(SplitPane, {
          initialRatio: 0.4,
          collapsible: true,
          step: 0.1,
          primary: createElement("div", null, "Primary"),
          secondary: createElement("div", null, "Secondary"),
          testId: "collapsible-split",
        }),
      ),
    );

    try {
      const handle = view.getByTestId("collapsible-split-handle");
      assert.equal(handle.getAttribute("aria-valuenow"), "40");

      dispatchKey(handle, "ArrowRight");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");

      assert.equal(handle.getAttribute("aria-orientation"), "vertical");
      const primary = view.getByTestId("collapsible-split-primary");
      assert.equal(primary.style.visibility, "");

      dispatchKey(handle, "Enter");
      assert.equal(handle.getAttribute("aria-valuenow"), "0");
      // Collapsed content leaves the tab order and the accessibility tree.
      assert.equal(primary.style.visibility, "hidden");

      dispatchKey(handle, "Enter");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");
      assert.equal(primary.style.visibility, "");

      dispatchPointer(handle, "click");
      dispatchPointer(handle, "click");
      assert.equal(handle.getAttribute("aria-valuenow"), "40");
    } finally {
      view.unmount();
    }
  });
  await it("renders a non-interactive divider when resizing is disabled in config", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { interaction: { resizing: { enabled: false } } } },
        createElement(SplitPane, {
          primary: createElement("div", null, "Primary"),
          secondary: createElement("div", null, "Secondary"),
          testId: "locked-split",
        }),
      ),
    );
    const handleMarkup = /<[^>]*data-testid="locked-split-handle"[^>]*>/u.exec(html)?.[0] ?? "";
    assert.ok(handleMarkup.includes('aria-orientation="vertical"'));
    assert.ok(!handleMarkup.includes("tabindex"));
    assert.ok(!handleMarkup.includes("ew-resize"));
  });
});
