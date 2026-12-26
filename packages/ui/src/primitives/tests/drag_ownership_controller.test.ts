import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { DragOwnershipController } from "../../../dist/primitives/index.web.js";

type Axis = "horizontal" | "vertical";

/** Builds nested elements from the outside in, each with the given style. */
function nest(document: Document, styles: readonly string[]): readonly HTMLElement[] {
  let parent: HTMLElement = document.body;
  return styles.map((style) => {
    const element = document.createElement("div");
    element.setAttribute("style", style);
    parent.append(element);
    parent = element;
    return element;
  });
}

/**
 * Presses the innermost element and lets every element try to take the drag on the way out, as
 * nested components do. Returns the index of the one that got it.
 */
function whoTakes(
  elements: readonly HTMLElement[],
  axis: Axis,
  init: PointerEventInit = {},
): number | undefined {
  const winners: number[] = [];
  for (const [index, element] of elements.entries()) {
    element.addEventListener(
      "pointerdown",
      (event) => {
        if (DragOwnershipController.take(event, axis)) {
          winners.push(index);
        }
      },
      { once: true },
    );
  }
  elements
    .at(-1)
    ?.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        composed: true,
        button: 0,
        buttons: 1,
        pointerId: 7,
        pointerType: "touch",
        ...init,
      }),
    );
  assert.ok(winners.length <= 1, "only one element gets it");
  return winners[0];
}

/** Gives an element that scrolls the size of its content. */
function fill(element: HTMLElement, contentHeight: number, scrollTop: number): void {
  const sizes = { clientHeight: 100, scrollHeight: contentHeight, scrollTop };
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(element, name, { configurable: true, value });
  }
}

await describe("DragOwnershipController", async () => {
  await it("gives a drag to the innermost element that handles it along the axis", () => {
    const env = DomTestController.createDomEnv();
    try {
      const { document } = env;
      assert.equal(whoTakes(nest(document, ["", "", ""]), "horizontal"), 2);
      const [outer, slider, thumb] = nest(document, ["", "touch-action: pan-y", ""]);
      assert.ok(outer !== undefined && slider !== undefined && thumb !== undefined);
      const press = (axis: Axis): boolean => {
        let isTaken = false;
        outer.addEventListener(
          "pointerdown",
          (event) => {
            isTaken = DragOwnershipController.take(event, axis);
          },
          { once: true },
        );
        thumb.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
        return isTaken;
      };
      assert.equal(press("horizontal"), false, "the slider handles it");
      assert.equal(press("vertical"), true);
    } finally {
      env.dispose();
    }
  });

  await it("leaves a drag to the panel that is open inside of the element", () => {
    const env = DomTestController.createDomEnv();
    try {
      const [sheet, layer, calendar] = nest(env.document, ["", "", ""]);
      assert.ok(sheet !== undefined && layer !== undefined && calendar !== undefined);
      layer.dataset.vxAnchorLayer = "true";
      const taken: boolean[] = [];
      for (const element of [sheet, calendar]) {
        element.addEventListener("pointerdown", (event) => {
          taken.push(DragOwnershipController.take(event, "vertical"));
        });
      }
      sheet.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
      assert.deepEqual(taken, [true]);
      layer.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
      assert.deepEqual(taken, [true, false], "a press in the panel");
    } finally {
      env.dispose();
    }
  });

  await it("leaves other buttons and text under the mouse alone", () => {
    const env = DomTestController.createDomEnv();
    try {
      const { document } = env;
      const right = { button: 2, pointerType: "mouse" };
      assert.equal(whoTakes(nest(document, [""]), "horizontal", right), undefined);

      const onText = (style: string, pointerType: string): number | undefined => {
        const [element] = nest(document, [style]);
        assert.ok(element !== undefined);
        element.textContent = "Some text";
        return whoTakes([element], "horizontal", { pointerType });
      };
      assert.equal(onText("", "mouse"), undefined, "the mouse selects it");
      assert.equal(onText("user-select: none", "mouse"), 0);
      // What Firefox reports for a text inside of such an element.
      const [row, label] = nest(document, ["user-select: none", "user-select: auto"]);
      assert.ok(row !== undefined && label !== undefined);
      label.textContent = "Some text";
      assert.equal(whoTakes([row, label], "horizontal", { pointerType: "mouse" }), 1);
      assert.equal(onText("", "touch"), 0);
    } finally {
      env.dispose();
    }
  });

  await it("notices when something inside has captured the pointer", () => {
    const env = DomTestController.createDomEnv();
    try {
      const [outer, item] = nest(env.document, ["", ""]);
      assert.ok(outer !== undefined && item !== undefined);
      let hasCapture = true;
      Object.defineProperty(item, "hasPointerCapture", { value: () => hasCapture });
      DragOwnershipController.recordCapture(item, 7);
      const { isCapturedInside } = DragOwnershipController;
      assert.equal(isCapturedInside({ currentTarget: outer, pointerId: 7 }), true);
      assert.equal(
        isCapturedInside({ currentTarget: item, pointerId: 7 }),
        false,
        "its own capture is not inside",
      );
      assert.equal(isCapturedInside({ currentTarget: outer, pointerId: 8 }), false);
      hasCapture = false;
      assert.equal(isCapturedInside({ currentTarget: outer, pointerId: 7 }), false);
    } finally {
      env.dispose();
    }
  });

  await it("knows whether a finger can still scroll something", () => {
    const env = DomTestController.createDomEnv();
    try {
      env.document.body.style.overflow = "hidden";
      const [area, content] = nest(env.document, ["overflow-y: auto", ""]);
      assert.ok(area !== undefined && content !== undefined);
      const canScroll = (direction: "up" | "down", scrollTop: number): boolean => {
        fill(area, 400, scrollTop);
        let isPossible = false;
        area.addEventListener(
          "pointerdown",
          (event) => {
            isPossible = DragOwnershipController.canScroll(event, direction);
          },
          { once: true },
        );
        content.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true }));
        return isPossible;
      };
      assert.equal(canScroll("down", 0), false, "nothing is above the top");
      assert.equal(canScroll("up", 0), true);
      assert.equal(canScroll("down", 50), true);
      assert.equal(canScroll("up", 300), false);
    } finally {
      env.dispose();
    }
  });

  await it("knows whether a finger scrolls something inside of the element that it would move", () => {
    const env = DomTestController.createDomEnv();
    try {
      const { document } = env;
      const [outer, dialog, area, text] = nest(document, [
        "overflow-y: auto",
        "touch-action: pan-x",
        "overflow-y: auto",
        "",
      ]);
      assert.ok(outer !== undefined && dialog !== undefined);
      assert.ok(area !== undefined && text !== undefined);
      fill(outer, 500, 50);
      fill(area, 500, 0);
      const scrolls = (handler: HTMLElement, pointerType: string): readonly boolean[] => {
        let result: readonly boolean[] = [];
        handler.addEventListener(
          "pointermove",
          (event) => {
            result = (["up", "down", "left"] as const).map((direction) =>
              DragOwnershipController.scrollsInside(event, direction),
            );
          },
          { once: true },
        );
        text.dispatchEvent(
          new PointerEvent("pointermove", { bubbles: true, composed: true, pointerType }),
        );
        return result;
      };
      assert.deepEqual(scrolls(dialog, "touch"), [true, false, false]);
      fill(area, 500, 400);
      assert.deepEqual(scrolls(dialog, "touch"), [false, true, false], "at the end");
      assert.deepEqual(scrolls(dialog, "mouse"), [false, false, false], "a mouse scrolls nothing");
      assert.deepEqual(scrolls(area, "touch"), [false, true, false], "the area itself");
      area.style.touchAction = "none";
      assert.deepEqual(scrolls(area, "touch"), [false, false, false], "it handles all drags");
    } finally {
      env.dispose();
    }
  });

  await it("treats a mouse without a pressed button as released", () => {
    const { isReleased } = DragOwnershipController;
    assert.equal(isReleased({ pointerType: "mouse", buttons: 0 }), true);
    assert.equal(isReleased({ pointerType: "mouse", buttons: 1 }), false);
    assert.equal(isReleased({ pointerType: "touch", buttons: 0 }), false);
    assert.equal(isReleased({}), false);
  });
});
