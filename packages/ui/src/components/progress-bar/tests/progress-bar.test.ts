import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { VolouxProvider } from "@voloux/surface";
import { renderSsr, renderWeb } from "@voloux/test-utils";

import { ProgressBar } from "../../../../dist/components/progress-bar/index.js";

await describe("ProgressBar", async () => {
  await it("renders progressbar semantics, buffer bar, and percentage label", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ProgressBar, {
          testId: "upload-progress",
          value: 64,
          bufferValue: 82,
          showLabel: true,
          tone: "brand",
        }),
      ),
    );

    try {
      const bar = view.getByTestId("upload-progress");
      assert.equal(bar.getAttribute("role"), "progressbar");
      assert.equal(bar.getAttribute("aria-valuemin"), "0");
      assert.equal(bar.getAttribute("aria-valuemax"), "100");
      assert.equal(bar.getAttribute("aria-valuenow"), "64");
      assert.equal(view.getByTestId("upload-progress-label").textContent, "64%");
      const buffer = view.getByTestId("upload-progress-buffer");
      const fill = view.getByTestId("upload-progress-fill");
      assert.equal(buffer.style.transform, "scaleX(0.82)");
      assert.equal(fill.style.transform, "scaleX(0.64)");
      assert.equal(fill.style.transformOrigin, "left center");
    } finally {
      view.unmount();
    }
  });

  await it("omits aria-valuenow when indeterminate and supports segmented SSR output", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(ProgressBar, { indeterminate: true, segments: 4 }),
      ),
    );
    assert.ok(html.includes('role="progressbar"'));
    assert.equal(html.includes("aria-valuenow"), false);
  });
});
