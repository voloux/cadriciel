import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  NativeScrollAreaController,
  NativeTouchController,
  TouchActionResolver,
} from "../../../../dist/core/index.js";

import type { NativeTouchNode } from "../../../../dist/core/index.js";

const at = (pageX: number, pageY: number) => ({ identifier: 1, pageX, pageY });

/** An area that scrolls downward, with the finger at its top unless an offset is given. */
function createArea(offset = 0): {
  readonly area: NativeScrollAreaController;
  readonly changes: readonly boolean[];
} {
  const changes: boolean[] = [];
  const area = new NativeScrollAreaController("vertical", (isHeld) => {
    changes.push(isHeld);
  });
  area.handlers.onLayout({ nativeEvent: { layout: { width: 300, height: 200 } } });
  area.handlers.onContentSizeChange(300, 500);
  area.handlers.onScroll({
    nativeEvent: {
      contentOffset: { x: 0, y: offset },
      contentSize: { width: 300, height: 500 },
      layoutMeasurement: { width: 300, height: 200 },
    },
  });
  return { area, changes };
}

/** A box that remembers whether it was told to give up the touch. */
function createBox(options: NativeTouchNode = {}): {
  readonly box: NativeTouchNode;
  readonly wasCancelled: () => boolean;
} {
  const state = { isCancelled: false };
  return {
    box: {
      ...options,
      cancelTouch: () => {
        state.isCancelled = true;
      },
    },
    wasCancelled: () => state.isCancelled,
  };
}

/** Puts a finger on views, listed from the innermost one outward. */
function touchOf(...nodes: readonly NativeTouchNode[]): NativeTouchController {
  const touch = NativeTouchController.open({}, at(100, 100));
  for (const node of nodes) {
    touch.enter(node);
  }
  return touch;
}

/** The axes along which an element with this `touch-action` handles drags. */
function claims(touchAction: string): readonly boolean[] {
  return (["horizontal", "vertical"] as const).map((axis) =>
    TouchActionResolver.claimsAxis(touchAction, axis),
  );
}

void describe("core/native-touch", async () => {
  await it("reads from touch-action which drags an element handles itself", () => {
    assert.deepEqual(claims(""), [false, false]);
    assert.deepEqual(claims("auto"), [false, false]);
    assert.deepEqual(claims("manipulation"), [false, false]);
    assert.deepEqual(claims("none"), [true, true]);
    assert.deepEqual(claims("pan-y"), [true, false]);
    assert.deepEqual(claims("pan-y pinch-zoom"), [true, false]);
    assert.deepEqual(claims("pan-x"), [false, true]);
    assert.deepEqual(claims("pan-x pan-y"), [false, false]);
    assert.equal(TouchActionResolver.claimsBothAxes("none"), true);
    assert.equal(TouchActionResolver.claimsBothAxes("pan-y"), false);
    assert.equal(TouchActionResolver.claimsBothAxes(undefined), false);
  });

  await it("gives every view the same touch of an event", () => {
    const event = {};
    const touch = NativeTouchController.open(event, at(0, 0));
    assert.ok(NativeTouchController.open(event, at(0, 0)) === touch);
    assert.ok(NativeTouchController.open(event, { ...at(0, 0), identifier: 2 }) !== touch);
    assert.ok(NativeTouchController.open({}, at(0, 0)) !== touch);
  });

  await it("scrolls while an area has more content the way the finger moves", () => {
    const { area } = createArea();
    assert.equal(area.canScroll("up"), true, "the content below comes up");
    assert.equal(area.canScroll("down"), false, "it is at its top");
    assert.equal(area.canScroll("left"), false);

    const scrolling = createBox();
    const up = touchOf(scrolling.box, area);
    up.capture(scrolling.box);
    up.move(at(100, 101));
    assert.equal(scrolling.wasCancelled(), false, "the direction is not known yet");
    up.move(at(101, 90));
    assert.equal(scrolling.wasCancelled(), true);
    assert.equal(up.isDrag, false);
    up.capture(scrolling.box);
    assert.equal(up.isCapturedBy(scrolling.box), false, "a finger that scrolls goes on scrolling");

    const dragged = createBox();
    const down = touchOf(dragged.box, area);
    down.capture(dragged.box);
    down.move(at(101, 110));
    assert.equal(dragged.wasCancelled(), false, "nothing can scroll this way");
    assert.equal(down.isDrag, true);
  });

  await it("leaves drags to controls that handle them, and keeps areas still meanwhile", () => {
    const { area, changes } = createArea(100);
    const slider = createBox({ touchAction: "pan-y" });
    const sideways = touchOf(slider.box, area);
    sideways.capture(slider.box);
    assert.deepEqual(changes, [], "the finger may still scroll");
    sideways.move(at(110, 102));
    assert.equal(slider.wasCancelled(), false);
    assert.deepEqual(changes, [true]);
    area.handlers.onTouchEnd();
    assert.deepEqual(changes, [true, false]);

    const pad = createBox({ touchAction: "none" });
    const drawing = NativeTouchController.open({}, at(100, 100));
    drawing.enter(pad.box);
    drawing.capture(pad.box);
    drawing.enter(area);
    assert.deepEqual(changes, [true, false, true], "also for areas around the control");
    drawing.move(at(100, 80));
    assert.equal(pad.wasCancelled(), false);
    assert.equal(drawing.isDrag, true);

    const picked = createBox({ holdsTouch: true });
    const row = touchOf(picked.box, createArea(100).area);
    row.capture(picked.box);
    row.move(at(100, 80));
    assert.equal(picked.wasCancelled(), false, "what a long press has picked up moves");
  });

  await it("lets a container take the finger from what is inside of it", () => {
    const inner = createBox();
    const container = createBox();
    const outer = createBox();
    const touch = touchOf(inner.box, container.box, outer.box);
    touch.move(at(120, 100));
    assert.equal(touch.reaches(inner.box), true);
    touch.capture(container.box);
    assert.deepEqual(
      [inner, container, outer].map((node) => node.wasCancelled()),
      [true, false, false],
    );
    assert.deepEqual(
      [inner, container, outer].map((node) => touch.reaches(node.box)),
      [false, true, true],
    );
    touch.release(container.box);
    assert.equal(touch.isDrag, false);
  });

  await it("does not lock an area when the view under the finger disappears", () => {
    const { area, changes } = createArea();
    const box = createBox({ touchAction: "none" });
    touchOf(box.box, area).capture(box.box);
    assert.deepEqual(changes, [true]);
    // The end of that touch never arrives.
    area.handlers.onTouchStart({ nativeEvent: at(0, 0) });
    assert.deepEqual(changes, [true, false]);
  });

  await it("lets rows scroll sideways either way until their start is known", () => {
    const row = new NativeScrollAreaController("horizontal", () => undefined);
    row.handlers.onLayout({ nativeEvent: { layout: { width: 300, height: 40 } } });
    assert.equal(row.canScroll("left"), false, "everything fits");
    row.handlers.onContentSizeChange(600, 40);
    assert.equal(row.canScroll("left"), true);
    assert.equal(row.canScroll("right"), true);
    assert.equal(row.canScroll("up"), false);
    row.handlers.onScroll({
      nativeEvent: {
        contentOffset: { x: 300, y: 0 },
        contentSize: { width: 600, height: 40 },
        layoutMeasurement: { width: 300, height: 40 },
      },
    });
    assert.equal(row.canScroll("left"), false, "it is at its end");
    assert.equal(row.canScroll("right"), true);
  });
});
