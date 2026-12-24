import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  Surface,
  SurfaceController,
  SurfaceModel,
  resolveSurfacePadding,
  resolveSurfaceRadius,
} from "../../../../dist/components/surface/index.js";

function renderedPadding(padding: string): string {
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      null,
      createElement(Surface, { padding, testId: "padded" }, "Text"),
    ),
  );
  try {
    return view.getByTestId("padded").style.padding;
  } finally {
    view.unmount();
  }
}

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

  await it("applies padding given as a size or as a CSS length", () => {
    assert.equal(renderedPadding("lg"), "24px");
    assert.equal(renderedPadding("1rem"), "1rem");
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
  });

  await it("takes numbers exactly and keeps the radius steps out of its padding", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        preset: "elevated",
        geometry: { spacingUnit: 4, radiusBase: 40 },
      }),
    );
    assert.equal(resolveSurfaceRadius("lg", tokens, null), tokens.radii.lg);
    assert.equal(resolveSurfaceRadius("lg", tokens, null, 24), tokens.radii.lg);
    assert.equal(resolveSurfaceRadius("lg", tokens, null, 8), 27);
    assert.equal(resolveSurfaceRadius("full", tokens, null, 8), tokens.radii.full);
    assert.equal(resolveSurfaceRadius(64, tokens, null, 8), 64);
    assert.equal(resolveSurfaceRadius(undefined, tokens, 6, 8), 6);
  });

  await it("takes up the same space with and without interaction", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass", interaction: { hover: { magnetism: 1 } } } },
        createElement(Surface, { interactive: true, testId: "card", tilt: true }, "Card"),
        createElement(
          Surface,
          { interactive: true, style: { flex: 1, minWidth: 0 }, testId: "column" },
          "Column",
        ),
        createElement(
          Surface,
          { interactive: true, style: { width: 240 }, testId: "fixed" },
          "Fixed",
        ),
      ),
    );
    try {
      const card = view.getByTestId("card");
      // A button is as wide as its content unless told otherwise. In a row it still hugs it.
      assert.equal(card.style.display, "flex");
      assert.equal(card.style.width, "100%");
      assert.equal(card.style.flexBasis, "content");
      const frame = card.querySelector<HTMLElement>("[data-vx-surface]");
      assert.ok(frame !== null);
      assert.equal(frame.style.width, "100%");
      assert.notEqual(frame.style.display, "flex");

      assert.equal(view.getByTestId("column").style.flexGrow, "1");
      assert.notEqual(view.getByTestId("column").style.flexBasis, "content");
      assert.equal(view.getByTestId("fixed").style.width, "240px");
      assert.notEqual(view.getByTestId("fixed").style.flexBasis, "content");
    } finally {
      view.unmount();
    }
  });
});
