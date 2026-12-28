import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  AspectRatio,
  AspectRatioController,
  AspectRatioModel,
  AspectRatioStyleResolver,
} from "../../../../dist/components/aspect-ratio/index.js";
import { Surface } from "../../../../dist/components/surface/index.js";

import type { AspectRatioProps } from "../../../../dist/components/aspect-ratio/index.js";

await describe("AspectRatio", async () => {
  await it("locks aspect ratio with safe overflow clipping and token radius", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          AspectRatio,
          { ratio: 4 / 3, radius: "md", testId: "media-frame" },
          createElement("div", null, "Media"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("media-frame");
      assert.equal(el.style.overflow, "hidden");
      assert.ok(el.style.aspectRatio.length > 0);
      assert.ok(el.style.borderRadius.length > 0);
    } finally {
      view.unmount();
    }
  });

  await it("gives the content a box that fills the frame exactly", () => {
    const cases: ReadonlyArray<{ props: AspectRatioProps; isInFrame: boolean }> = [
      { props: {}, isInFrame: false },
      { props: { style: { width: 320, borderWidth: 1, padding: 8 } }, isInFrame: false },
      // An app that lays out the content itself, or lets it grow the frame, needs it in the frame.
      { props: { style: { display: "flex", alignItems: "center" } }, isInFrame: true },
      { props: { style: { gap: 8 } }, isInFrame: true },
      { props: { overflow: "visible" }, isInFrame: true },
      { props: { as: "figure" }, isInFrame: true },
    ];
    for (const { props, isInFrame } of cases) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          createElement(
            AspectRatio,
            { ratio: 16 / 9, testId: "media-frame", ...props },
            createElement("span", { "data-testid": "media" }, "Media"),
          ),
        ),
      );
      try {
        const frame = view.getByTestId("media-frame");
        const parent = view.getByTestId("media").parentElement;
        const name = JSON.stringify(props);
        assert.equal(parent === frame, isInFrame, name);
        if (!isInFrame) {
          assert.equal(parent?.style.flexGrow, "1", name);
          // Out of the flow, it would leave a frame that hugs it without a width.
          assert.equal(parent.style.position, "", name);
        }
      } finally {
        view.unmount();
      }
    }
  });

  await it("inherits concentric radius from a parent Surface", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Surface,
          { radius: 24, padding: 8 },
          createElement(
            AspectRatio,
            { ratio: 1, testId: "nested-frame" },
            createElement("div", null, "Square"),
          ),
        ),
      ),
    );

    try {
      const el = view.getByTestId("nested-frame");
      assert.equal(el.style.borderRadius, "16px");
    } finally {
      view.unmount();
    }
  });

  await it("updates AspectRatioModel and AspectRatioController state for ratio, radius, and reduced motion", () => {
    const model = new AspectRatioModel();
    const controller = new AspectRatioController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().safeRatio, AspectRatioModel.DEFAULT_RATIO);

    controller.syncOptions({
      ratio: 2,
      radius: 12,
      radii: { none: 0, xs: 2, sm: 4, md: 8, lg: 12, xl: 16, full: 9999 },
      concentricRadius: 6,
      systemReducedMotion: false,
      configReducedMotion: "instant",
      durationScale: 1,
    });

    assert.equal(controller.getState().safeRatio, 2);
    assert.equal(controller.getState().resolvedRadius, 12);
    assert.equal(controller.getState().reducedMotion, true);
    assert.equal(typeof AspectRatioStyleResolver.resolve, "function");
  });
});
