import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { DragOwnershipController } from "../../../../../dist/primitives/index.web.js";

import type { ReactElement } from "react";

import type { BoxPointerEvent, BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

function dispatchWheel(element: Element): boolean {
  const event = new Event("wheel", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "deltaY", { value: 40 });
  act(() => {
    element.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

/** Sends a touch event with one finger and returns whether its default was prevented. */
function dispatchTouch(element: Element, type: string, clientX: number, clientY: number): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(event, "touches", { value: [{ clientX, clientY }] });
  act(() => {
    element.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

function readTouchMark(props: Partial<BoxProps>): string | null {
  const tree = DomTestController.renderWeb(createElement(Box, { ...props, testId: "box" }));
  const mark = tree.getByTestId("box").getAttribute("data-vx-holds-touch");
  tree.unmount();
  return mark;
}

/** Moves a finger on a box and returns whether the box kept the browser from scrolling. */
function holdsBackScrolling(props: Partial<BoxProps>, x: number, y: number): boolean {
  const tree = DomTestController.renderWeb(createElement(Box, { testId: "box", ...props }));
  try {
    const box = tree.getByTestId("box");
    dispatchTouch(box, "touchstart", 100, 100);
    return dispatchTouch(box, "touchmove", 100 + x, 100 + y);
  } finally {
    tree.unmount();
  }
}

function isScrollingColumn(style: PrimitiveStyle): boolean {
  const tree = DomTestController.renderWeb(createElement(Box, { testId: "box", style }));
  try {
    return tree.getByTestId("box").hasAttribute("data-vx-scroll-column");
  } finally {
    tree.unmount();
  }
}

/** Presses a box inside of a page, moves the pointer out of it, and returns what the box heard. */
function dragOutOf(
  handlers: readonly string[],
  options: {
    readonly pointerType?: string;
    readonly button?: number;
    /** Another element captures the pointer, such as a container that is swiped. */
    readonly isTaken?: boolean;
    /** How the press ends: with a release, with a menu of the browser, or without any event. */
    readonly end?: "release" | "menu" | "unreported";
  } = {},
): readonly string[] {
  const { pointerType = "mouse", button = 0, isTaken = false, end = "release" } = options;
  const heard: string[] = [];
  const listeners = Object.fromEntries(
    handlers.map((name) => [
      name,
      ({ clientX, clientY }: BoxPointerEvent): void => {
        heard.push(`${name.replace("onPointer", "").toLowerCase()} ${clientX},${clientY}`);
      },
    ]),
  );
  const tree = DomTestController.renderWeb(
    createElement("main", null, createElement(Box, { testId: "box", ...listeners })),
  );
  try {
    const box = tree.getByTestId("box");
    const outside = tree.container;
    Object.defineProperty(outside, "hasPointerCapture", { value: () => isTaken });
    const send = (node: Element, type: string, clientX: number, buttons: number): void => {
      const init = { bubbles: true, button, buttons, clientX, clientY: 8, pointerId: 1 };
      act(() => {
        node.dispatchEvent(new PointerEvent(type, { ...init, pointerType }));
      });
    };
    send(box, "pointerdown", 10, 1);
    send(box, "pointermove", 14, 1);
    send(outside, "pointermove", 60, 1);
    send(outside, "pointermove", 90, 1);
    if (end !== "unreported") {
      send(outside, end === "menu" ? "contextmenu" : "pointerup", 90, 0);
      send(outside, "pointermove", 120, 0);
    }
    send(box, "pointermove", 12, 0);
    return heard;
  } finally {
    tree.unmount();
  }
}

await describe("Box", async () => {
  await it("renders semantic element, ARIA attributes, dir, and content", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {
          as: "section",
          id: "main-section",
          role: "region",
          ariaLabel: "Primary content",
          ariaExpanded: true,
          ariaBusy: false,
          dir: "rtl",
          testId: "box-el",
          style: { display: "flex", padding: 12 },
        },
        "Box content",
      ),
    );

    try {
      const el = tree.getByTestId("box-el");
      assert.equal(el.tagName, "SECTION");
      assert.equal(el.id, "main-section");
      assert.equal(el.getAttribute("role"), "region");
      assert.equal(el.getAttribute("aria-label"), "Primary content");
      assert.equal(el.getAttribute("aria-expanded"), "true");
      assert.equal(el.getAttribute("dir"), "rtl");
      assert.equal(el.textContent, "Box content");
    } finally {
      tree.unmount();
    }
  });

  await it("gives focusable boxes the brand's focus ring unless they set an outline", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        { testId: "static" },
        createElement(Box, { tabIndex: 0, testId: "default" }),
        createElement(Box, { focusRing: "inside", tabIndex: 0, testId: "inside" }),
        createElement(Box, { style: { outline: "none" }, tabIndex: 0, testId: "own-ring" }),
      ),
    );
    try {
      const ringOf = (id: string): string | null =>
        tree.getByTestId(id).getAttribute("data-vx-focus-ring");
      assert.equal(ringOf("static"), null);
      assert.equal(ringOf("default"), "outside");
      assert.equal(ringOf("inside"), "inside");
      assert.equal(ringOf("own-ring"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("forwards extended ARIA hierarchy, set, sort, and orientation attributes", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {
          testId: "aria-extra-box",
          ariaLevel: 2,
          ariaMultiSelectable: true,
          ariaPosInSet: 1,
          ariaSetSize: 3,
          ariaSort: "ascending",
          ariaOrientation: "horizontal",
          ariaRowCount: 201,
          ariaRowIndex: 12,
          ariaColCount: 30,
          ariaColIndex: 4,
        },
        "Item",
      ),
    );

    try {
      const box = tree.getByTestId("aria-extra-box");
      assert.equal(box.getAttribute("aria-level"), "2");
      assert.equal(box.getAttribute("aria-multiselectable"), "true");
      assert.equal(box.getAttribute("aria-posinset"), "1");
      assert.equal(box.getAttribute("aria-setsize"), "3");
      assert.equal(box.getAttribute("aria-sort"), "ascending");
      assert.equal(box.getAttribute("aria-orientation"), "horizontal");
      assert.equal(box.getAttribute("aria-rowcount"), "201");
      assert.equal(box.getAttribute("aria-rowindex"), "12");
      assert.equal(box.getAttribute("aria-colcount"), "30");
      assert.equal(box.getAttribute("aria-colindex"), "4");
    } finally {
      tree.unmount();
    }
  });

  await it("normalizes numeric lineHeight > 4 to px and keeps unitless ratio <= 4", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(Box, { style: { lineHeight: 22 }, testId: "box-lh-px" }, "Box px"),
        createElement(Box, { style: { lineHeight: 1.4 }, testId: "box-lh-unitless" }, "Box ratio"),
      ),
    );

    try {
      assert.equal(tree.getByTestId("box-lh-px").style.lineHeight, "22px");
      assert.equal(tree.getByTestId("box-lh-unitless").style.lineHeight, "1.4");
    } finally {
      tree.unmount();
    }
  });

  await it("is not left by a finger that it holds, as Safari on an iPhone reports", () => {
    const leaves: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {
          testId: "around",
          onPointerLeave: () => {
            leaves.push("around");
          },
        },
        createElement(
          Box,
          {
            testId: "row",
            onPointerLeave: () => {
              leaves.push("row");
            },
          },
          createElement(Box, { testId: "content" }),
        ),
      ),
    );
    try {
      let isCaptured = true;
      const row = tree.getByTestId("row");
      Object.defineProperty(row, "hasPointerCapture", { value: () => isCaptured });
      DragOwnershipController.recordCapture(row, 5);
      const leave = (id: string): void => {
        act(() => {
          tree
            .getByTestId(id)
            .dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerId: 5 }));
        });
      };
      leave("content");
      assert.deepEqual(leaves, [], "the row has taken the finger from its content");
      isCaptured = false;
      leave("row");
      assert.deepEqual(leaves, ["row", "around"], "the finger is lifted");
    } finally {
      tree.unmount();
    }
  });

  await it("reports a lost pointer capture only when it was its own", () => {
    let losses = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {
          testId: "container",
          onLostPointerCapture: () => {
            losses += 1;
          },
        },
        createElement("span", { "data-testid": "pressed" }, "Pressed"),
      ),
    );
    try {
      for (const id of ["pressed", "container"]) {
        act(() => {
          tree.getByTestId(id).dispatchEvent(new Event("lostpointercapture", { bubbles: true }));
        });
      }
      assert.equal(losses, 1, "a finger that the box takes over is lost by what was pressed");
    } finally {
      tree.unmount();
    }
  });

  await it("hears where a pressed mouse goes until it is released, as it does for a finger", () => {
    const drag = ["Down", "Move", "Up", "Cancel", "Leave"].map((name) => `onPointer${name}`);
    const inside = ["down 10,8", "move 14,8"];
    const outside = ["move 60,8", "move 90,8", "cancel 90,8", "leave 90,8"];
    const hover = "move 12,8";
    assert.deepEqual(dragOutOf(drag), [...inside, ...outside, hover]);
    assert.deepEqual(
      dragOutOf(drag, { end: "menu" }),
      [...inside, ...outside, hover],
      "a click with Ctrl on a Mac opens a menu, which gets the release",
    );
    assert.deepEqual(
      dragOutOf(drag, { end: "unreported" }),
      [...inside, "move 60,8", "move 90,8", "cancel 12,8", hover],
      "after a release over a frame, the mouse comes back without a pressed button",
    );
    assert.deepEqual(
      dragOutOf(drag, { isTaken: true }),
      [...inside, "cancel 120,8", hover],
      "the drag belongs to another element, but the press must not outlive it",
    );
    assert.deepEqual(dragOutOf(drag, { button: 2 }), [...inside, hover], "another button");
    assert.deepEqual(
      dragOutOf(drag, { pointerType: "touch" }),
      [...inside, hover],
      "browsers report a finger to the box that it touched, so nothing is missing",
    );
    assert.deepEqual(
      dragOutOf(["onPointerDown", "onPointerMove", "onPointerLeave"]),
      [...inside, hover],
      "a box that does not ask for the end of a press only follows the pointer above it",
    );
  });

  await it("does not hear of the mouse any more once it is gone", () => {
    const heard: number[] = [];
    const handlers = {
      onPointerDown: (): void => {},
      onPointerMove: ({ clientX }: BoxPointerEvent): void => {
        heard.push(clientX);
      },
      onPointerUp: (): void => {},
    };
    const tree = DomTestController.renderWeb(createElement(Box, { ...handlers, testId: "handle" }));
    try {
      const handle = tree.getByTestId("handle");
      const init = { bubbles: true, buttons: 1, pointerId: 1, pointerType: "mouse" };
      act(() => {
        handle.dispatchEvent(new PointerEvent("pointerdown", { ...init, clientX: 10 }));
        document.body.dispatchEvent(new PointerEvent("pointermove", { ...init, clientX: 20 }));
      });
      tree.rerender(createElement("p", null, "Closed"));
      act(() => {
        document.body.dispatchEvent(new PointerEvent("pointermove", { ...init, clientX: 30 }));
      });
      assert.deepEqual(heard, [20]);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the browser from scrolling only while it handles the finger", () => {
    assert.equal(holdsBackScrolling({}, 0, 20), false);
    assert.equal(holdsBackScrolling({ swipeDirections: ["down"] }, 0, 20), true);
    assert.equal(holdsBackScrolling({ swipeDirections: ["down"] }, 0, -20), false);
    assert.equal(holdsBackScrolling({ swipeDirections: ["down"] }, 20, 4), false);
    assert.equal(holdsBackScrolling({ swipeDirections: ["left"] }, -20, 4), true);
    assert.equal(
      holdsBackScrolling({ holdsTouch: false }, 0, 20),
      false,
      "nothing is picked up yet",
    );
    assert.equal(holdsBackScrolling({ holdsTouch: true }, 0, 20), true);
  });

  await it("says where a held finger does something, so that phones select no text there", () => {
    assert.deepEqual([{}, { holdsTouch: false }, { holdsTouch: true }].map(readTouchMark), [
      null,
      "true",
      "true",
    ]);
  });

  await it("marks columns that scroll, whose items keep their size", () => {
    const column = { display: "flex", flexDirection: "column", overflowY: "auto" } as const;
    assert.equal(isScrollingColumn(column), true);
    assert.equal(isScrollingColumn({ ...column, overflowY: "hidden" }), false);
    assert.equal(isScrollingColumn({ ...column, flexDirection: "row" }), false);
  });

  await it("lets onWheel cancel scroll, invokes the latest handler, and detaches when removed", () => {
    const calls: string[] = [];

    const renderBox = (label: string | null): ReactElement =>
      createElement(
        Box,
        {
          testId: "wheel-box",
          ...(label === null
            ? {}
            : {
                onWheel: (event: { readonly preventDefault: () => void }) => {
                  calls.push(label);
                  event.preventDefault();
                },
              }),
        },
        "Wheel",
      );

    const tree = DomTestController.renderWeb(renderBox("first"));
    try {
      assert.equal(dispatchWheel(tree.getByTestId("wheel-box")), true);
      tree.rerender(renderBox("second"));
      assert.equal(dispatchWheel(tree.getByTestId("wheel-box")), true);
      assert.deepEqual(calls, ["first", "second"]);

      tree.rerender(renderBox(null));
      assert.equal(dispatchWheel(tree.getByTestId("wheel-box")), false);
      assert.deepEqual(calls, ["first", "second"]);
    } finally {
      tree.unmount();
    }
  });
});
