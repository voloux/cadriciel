import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Surface,
  SurfaceController,
  SurfaceModel,
  resolveSurfacePadding,
  resolveSurfaceRadius,
} from "../../../../dist/components/surface/index.js";

await describe("Surface", async () => {
  await it("renders a non-interactive material surface with token radius and padding", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Surface,
          {
            tier: "raised",
            tone: "brand",
            emphasis: "soft",
            radius: "lg",
            padding: "4",
            testId: "card-surface",
          },
          "Surface Content",
        ),
      ),
    );

    try {
      const el = view.getByTestId("card-surface");
      assert.equal(el.getAttribute("data-vx-surface"), "raised");
      assert.equal(el.getAttribute("data-vx-emphasis"), "soft");
      assert.equal(el.textContent, "Surface Content");
      assert.ok(Number(el.getAttribute("data-vx-radius")) > 0);
    } finally {
      view.unmount();
    }
  });

  await it("propagates concentric inner radius to nested surfaces", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Surface,
          { tier: "raised", radius: 20, padding: 8, testId: "outer-surface" },
          createElement(Surface, { tier: "base", testId: "inner-surface" }, "Inner"),
        ),
      ),
    );

    try {
      const outer = view.getByTestId("outer-surface");
      const inner = view.getByTestId("inner-surface");
      const outerRadius = Number(outer.getAttribute("data-vx-radius"));
      const innerRadius = Number(inner.getAttribute("data-vx-radius"));
      assert.equal(outerRadius, 20);
      assert.ok(innerRadius < outerRadius);
    } finally {
      view.unmount();
    }
  });

  await it("renders an InteractiveSurface when interactive is true and handles press", () => {
    let pressedCount = 0;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Surface,
          {
            interactive: true,
            tier: "floating",
            emphasis: "glass",
            accessibilityLabel: "Action card",
            onPress: () => {
              pressedCount += 1;
            },
            testId: "interactive-surface",
          },
          "Click me",
        ),
      ),
    );

    try {
      const el = view.getByTestId("interactive-surface");
      assert.equal(el.getAttribute("data-vx-interactive"), "true");
      assert.equal(el.getAttribute("aria-label"), "Action card");
      DomTestController.dispatchPointer(el, "click");
      assert.equal(pressedCount, 1);
    } finally {
      view.unmount();
    }
  });

  await it("resolves non-interactive surface state via SurfaceModel and SurfaceController", () => {
    const model = new SurfaceModel();
    const controller = new SurfaceController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(SurfaceModel.resolveNonInteractiveState({ disabled: true }), "disabled");
    assert.equal(SurfaceModel.resolveNonInteractiveState({ loading: true }), "loading");
    assert.equal(SurfaceModel.resolveNonInteractiveState({ invalid: true }), "invalid");
    assert.equal(SurfaceModel.resolveNonInteractiveState({ selected: true }), "selected");
    assert.equal(SurfaceModel.resolveNonInteractiveState({ state: "hover" }), "hover");
    assert.equal(typeof resolveSurfacePadding, "function");
    assert.equal(typeof resolveSurfaceRadius, "function");
  });
});
