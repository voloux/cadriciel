import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  IconSlot,
  IconSlotController,
  IconSlotModel,
} from "../../../../../dist/shared/components/icon-slot/index.js";

await describe("IconSlot", async () => {
  await it("classifies bootstrap names, structural aliases, text glyphs, and custom nodes", () => {
    assert.deepEqual(IconSlotModel.resolveState("check"), { kind: "bootstrap", name: "check" });
    const structural = IconSlotModel.resolveState("chevron-down");
    assert.equal(structural.kind, "bootstrap");
    assert.deepEqual(IconSlotModel.resolveState("★"), { kind: "text", text: "★" });
    assert.deepEqual(IconSlotModel.resolveState(createElement("span", null, "X")), {
      kind: "node",
    });

    const controller = new IconSlotController("check");
    assert.deepEqual(controller.getState(), { kind: "bootstrap", name: "check" });
    controller.syncIcon("★");
    assert.deepEqual(controller.getState(), { kind: "text", text: "★" });
  });

  await it("renders bootstrap SVG icons, plain text icons, and passthrough React elements", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(
          "div",
          { "data-testid": "bootstrap-wrap" },
          createElement(IconSlot, { icon: "check", size: 16, color: "#111111" }),
        ),
        createElement(
          "div",
          { "data-testid": "text-wrap" },
          createElement(IconSlot, { icon: "★", size: 14, color: "#222222" }),
        ),
        createElement(
          "div",
          { "data-testid": "node-wrap" },
          createElement(IconSlot, {
            icon: createElement("em", { "data-custom-icon": "true" }, "C"),
            size: 16,
            color: "#333333",
          }),
        ),
      ),
    );

    try {
      assert.ok(tree.getByTestId("bootstrap-wrap").querySelector("svg") !== null);
      assert.equal(tree.getByTestId("text-wrap").textContent, "★");
      assert.ok(tree.getByTestId("node-wrap").querySelector("[data-custom-icon='true']") !== null);
    } finally {
      tree.unmount();
    }
  });
});
