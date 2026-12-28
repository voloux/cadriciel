import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Divider,
  DividerController,
  DividerModel,
  DividerStyleResolver,
} from "../../../../dist/components/divider/index.js";

await describe("Divider", async () => {
  await it("renders a decorative horizontal hairline divider by default", () => {
    const view = DomTestController.renderWeb(
      createElement(VolouxProvider, null, createElement(Divider, { testId: "h-divider" })),
    );

    try {
      const el = view.getByTestId("h-divider");
      assert.equal(el.getAttribute("aria-hidden"), "true");
      assert.equal(el.getAttribute("role"), "none");
      assert.equal(el.style.borderTopWidth, "1px");
      assert.equal(el.style.borderTopStyle, "solid");
    } finally {
      view.unmount();
    }
  });

  await it("renders vertical dashed and labeled semantic separator variants", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          "div",
          null,
          createElement(Divider, {
            orientation: "vertical",
            variant: "dashed",
            decorative: false,
            ariaLabel: "Section break",
            testId: "v-divider",
          }),
          createElement(Divider, { label: "OR", testId: "labeled-divider" }),
          createElement(Divider, { testId: "plain-divider" }),
        ),
      ),
    );

    try {
      const vertical = view.getByTestId("v-divider");
      assert.equal(vertical.getAttribute("role"), "separator");
      assert.equal(vertical.getAttribute("aria-label"), "Section break");
      assert.equal(vertical.style.borderInlineStartWidth, "1px");
      assert.equal(vertical.style.borderInlineStartStyle, "dashed");

      assert.equal(vertical.getAttribute("aria-orientation"), "vertical");

      const labeled = view.getByTestId("labeled-divider");
      assert.equal(labeled.getAttribute("role"), "separator");
      assert.equal(labeled.textContent, "OR");
      // Separator children are presentational: the visible label has to be the name.
      assert.equal(labeled.getAttribute("aria-label"), "OR");
      assert.equal(labeled.getAttribute("aria-orientation"), "horizontal");
      assert.equal(view.getByTestId("plain-divider").getAttribute("aria-orientation"), null);
    } finally {
      view.unmount();
    }
  });

  await it("updates DividerModel and DividerController state for orientation and decorative status", () => {
    const model = new DividerModel();
    const controller = new DividerController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().orientation, "horizontal");
    assert.equal(controller.getState().isDecorative, true);

    controller.syncOptions({
      orientation: "vertical",
      variant: "dashed",
      hasLabel: true,
      labelText: "OR",
      animated: true,
      systemReducedMotion: false,
      configReducedMotion: "instant",
      durationScale: 1,
    });

    assert.equal(controller.getState().orientation, "vertical");
    assert.equal(controller.getState().variant, "dashed");
    assert.equal(controller.getState().isDecorative, false);
    assert.equal(controller.getState().labelledName, "OR");
    assert.equal(controller.getState().reducedMotion, true);
    assert.equal(typeof DividerStyleResolver.resolve, "function");
  });
});
