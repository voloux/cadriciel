import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Stack,
  StackController,
  StackModel,
  StackStyleResolver,
} from "../../../../dist/components/stack/index.js";

await describe("Stack", async () => {
  await it("renders a vertical flex stack with token gap and alignment", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Stack,
          { gap: "4", align: "center", justify: "between", testId: "v-stack" },
          createElement("span", { key: "a" }, "A"),
          createElement("span", { key: "b" }, "B"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("v-stack");
      assert.equal(el.style.display, "flex");
      // Default config direction ("auto") inherits from the document; no dir attribute.
      assert.equal(el.getAttribute("dir"), null);
      assert.equal(el.style.flexDirection, "column");
      assert.equal(el.style.alignItems, "center");
      assert.equal(el.style.justifyContent, "space-between");
      assert.ok(el.style.gap.length > 0);
    } finally {
      view.unmount();
    }
  });

  await it("auto-inserts dividers only between non-null children", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Stack,
          {
            direction: "horizontal",
            wrap: true,
            divider: createElement("span", { "data-divider": "true" }, "|"),
            testId: "h-stack",
          },
          createElement("span", { key: "first" }, "First"),
          null,
          false,
          createElement("span", { key: "second" }, "Second"),
          createElement("span", { key: "third" }, "Third"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("h-stack");
      assert.equal(el.style.flexDirection, "row");
      assert.equal(el.style.flexWrap, "wrap");
      const dividers = view.queryAll("[data-divider='true']");
      assert.equal(dividers.length, 2);
    } finally {
      view.unmount();
    }
  });

  await it("resolves logical RTL alignment on vertical stacks", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { direction: "rtl" } } },
        createElement(
          Stack,
          { align: "start", testId: "rtl-stack" },
          createElement("span", { key: "a" }, "RTL"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("rtl-stack");
      assert.equal(el.getAttribute("dir"), "rtl");
      assert.equal(el.style.alignItems, "flex-start");
    } finally {
      view.unmount();
    }
  });

  await it("updates StackModel and StackController state for direction and reduced motion", () => {
    const model = new StackModel({
      configDirection: "auto",
      systemReducedMotion: false,
      configReducedMotion: "respect",
      durationScale: 1,
    });
    const controller = new StackController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().writingDirection, "ltr");
    assert.equal(controller.getState().dirAttribute, undefined);
    assert.equal(controller.getState().reducedMotion, false);

    controller.syncOptions({
      dir: "rtl",
      configDirection: "auto",
      systemReducedMotion: false,
      configReducedMotion: "instant",
      durationScale: 1,
    });

    assert.equal(controller.getState().writingDirection, "rtl");
    assert.equal(controller.getState().dirAttribute, "rtl");
    assert.equal(controller.getState().reducedMotion, true);
    assert.equal(StackController.extractStableKey({ key: "row-1" }, 0), "row-1");
    assert.equal(StackController.extractStableKey("plain", 2), "item-2");
    assert.equal(typeof StackStyleResolver.resolve, "function");
  });
});
