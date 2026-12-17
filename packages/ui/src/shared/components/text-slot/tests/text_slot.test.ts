import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  TextSlot,
  TextSlotController,
  TextSlotModel,
} from "../../../../../dist/shared/components/text-slot/index.js";

await describe("TextSlot", async () => {
  await it("wraps string and number primitives in a styled span and passes React elements through", () => {
    assert.deepEqual(TextSlotModel.resolveState("Hello"), { kind: "primitive", value: "Hello" });
    assert.deepEqual(TextSlotModel.resolveState(42), { kind: "primitive", value: 42 });
    assert.deepEqual(TextSlotModel.resolveState(createElement("strong", null, "Bold")), {
      kind: "node",
    });

    const controller = new TextSlotController("Initial");
    assert.deepEqual(controller.getState(), { kind: "primitive", value: "Initial" });
    controller.syncContent(99);
    assert.deepEqual(controller.getState(), { kind: "primitive", value: 99 });

    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(
          "div",
          { "data-testid": "str-wrap" },
          createElement(TextSlot, { content: "Label", style: { fontWeight: 600 } }),
        ),
        createElement(
          "div",
          { "data-testid": "num-wrap" },
          createElement(TextSlot, { content: 7 }),
        ),
        createElement(
          "div",
          { "data-testid": "node-wrap" },
          createElement(TextSlot, { content: createElement("strong", null, "Custom") }),
        ),
      ),
    );

    try {
      const strSpan = tree.getByTestId("str-wrap").querySelector("span");
      assert.ok(strSpan instanceof HTMLElement);
      assert.equal(strSpan.textContent, "Label");
      assert.equal(strSpan.style.fontWeight, "600");

      assert.equal(tree.getByTestId("num-wrap").textContent, "7");
      assert.ok(tree.getByTestId("node-wrap").querySelector("strong") !== null);
    } finally {
      tree.unmount();
    }
  });
});
