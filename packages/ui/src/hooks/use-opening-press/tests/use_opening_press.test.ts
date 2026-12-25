import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useOpeningPress } from "../../../../dist/hooks/use-opening-press/index.js";

type OpeningPressSnapshot = ReturnType<typeof useOpeningPress>;

function useOpeningPressProbe(props: {
  readonly onCapture: (value: OpeningPressSnapshot) => void;
}): null {
  props.onCapture(useOpeningPress());
  return null;
}

function renderProbe(): { readonly press: OpeningPressSnapshot; readonly unmount: () => void } {
  const captured: OpeningPressSnapshot[] = [];
  const tree = DomTestController.renderWeb(
    createElement(useOpeningPressProbe, {
      onCapture: (value) => {
        captured.push(value);
      },
    }),
  );
  const press = captured.at(-1);
  assert.ok(press !== undefined);
  return { press, unmount: tree.unmount };
}

function sendPointer(type: string, init: PointerEventInit): void {
  document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }));
}

async function waitForTimers(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 5);
  });
}

await describe("useOpeningPress", async () => {
  await it("takes the click that ends the press, however long the press takes", async () => {
    const { press, unmount } = renderProbe();
    try {
      const ends: string[] = [];
      press.begin({
        pointer: { pointerId: 3, clientX: 10, clientY: 10 },
        triggerNode: document.body,
        onEnd: () => {
          ends.push("end");
        },
      });
      await waitForTimers();
      assert.equal(press.isActive(), true);

      // Another finger is lifted meanwhile.
      sendPointer("pointerup", { pointerId: 8 });
      await waitForTimers();
      assert.equal(press.isActive(), true);

      // The browser sends the click right after the release.
      sendPointer("pointerup", { pointerId: 3 });
      assert.equal(press.consumeClick(), true);
      assert.equal(press.consumeClick(), false);
      await waitForTimers();
      assert.equal(press.isActive(), false);
      assert.deepEqual(ends, ["end"]);
    } finally {
      unmount();
    }
  });

  await it("ends without a click when the pointer is released elsewhere or taken away", async () => {
    const { press, unmount } = renderProbe();
    try {
      for (const type of ["pointerup", "pointercancel"]) {
        press.begin({ pointer: { pointerId: 1 }, triggerNode: document.body });
        sendPointer(type, { pointerId: 1 });
        // oxlint-disable-next-line no-await-in-loop -- One press ends before the next one begins.
        await waitForTimers();
        assert.equal(press.consumeClick(), false, type);
      }
    } finally {
      unmount();
    }
  });

  await it("reports a drag once, and only when the pointer has left its place", () => {
    const { press, unmount } = renderProbe();
    try {
      let drags = 0;
      press.begin({
        pointer: { pointerId: 1, clientX: 100, clientY: 100 },
        triggerNode: document.body,
        onDrag: () => {
          drags += 1;
        },
      });
      sendPointer("pointermove", { pointerId: 1, clientX: 103, clientY: 100 });
      assert.equal(drags, 0, "a hand is never quite still");
      sendPointer("pointermove", { pointerId: 2, clientX: 300, clientY: 100 });
      assert.equal(drags, 0, "another pointer");
      sendPointer("pointermove", { pointerId: 1, clientX: 100, clientY: 106 });
      sendPointer("pointermove", { pointerId: 1, clientX: 100, clientY: 140 });
      assert.equal(drags, 1);
    } finally {
      unmount();
    }
  });
});
