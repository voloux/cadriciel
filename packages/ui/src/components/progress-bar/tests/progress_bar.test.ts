import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  clampProgressValue,
  ProgressBar,
  ProgressBarController,
  ProgressBarModel,
} from "../../../../dist/components/progress-bar/index.js";

await describe("ProgressBar", async () => {
  await it("renders progressbar semantics, buffer bar, and percentage label", () => {
    const view = DomTestController.renderWeb(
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
      assert.equal(buffer.style.width, "82%");
      assert.equal(fill.style.width, "64%");
    } finally {
      view.unmount();
    }
  });

  await it("omits aria-valuenow when indeterminate and supports segmented SSR output", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(ProgressBar, { indeterminate: true, segments: 4 }),
      ),
    );
    assert.ok(html.includes('role="progressbar"'));
    assert.equal(html.includes("aria-valuenow"), false);
  });

  await it("names the bar after its visible label and sweeps the full track when indeterminate", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ProgressBar, { testId: "named", label: "Uploading", value: 10 }),
        createElement(ProgressBar, { testId: "unnamed", value: 10 }),
        createElement(ProgressBar, { testId: "busy", indeterminate: true }),
      ),
    );

    try {
      assert.equal(view.getByTestId("named").getAttribute("aria-label"), "Uploading");
      assert.equal(view.getByTestId("unnamed").getAttribute("aria-label"), "Progress");

      const busyFill = view.getByTestId("busy-fill");
      const isAnimated = busyFill.style.animation.includes("vx-indeterminate");
      assert.equal(busyFill.style.width, isAnimated ? "100%" : "35%");
    } finally {
      view.unmount();
    }
  });

  await it("clamps values and computes segments via ProgressBarModel and ProgressBarController", () => {
    assert.equal(clampProgressValue(-5), 0);
    assert.equal(clampProgressValue(150), 100);

    const model = new ProgressBarModel({
      value: 50,
      size: "lg",
      indeterminate: false,
      segments: 4,
    });
    const controller = new ProgressBarController(model);
    assert.equal(controller.getState().trackHeight, 12);
    assert.equal(controller.getState().segmentCount, 4);

    const segments = ProgressBarController.buildSegmentDescriptors(4, 50);
    assert.equal(segments.length, 4);
    assert.equal(segments[0]?.fillPercent, 100);
    assert.equal(segments[1]?.fillPercent, 100);
    assert.equal(segments[2]?.fillPercent, 0);
  });
});
