import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  NativePressController,
  NativeScrollAreaController,
  NativeTouchController,
  TouchActionResolver,
  useNativePress,
} from "../../../../dist/core/index.js";

import type {
  NativePress,
  NativePressActions,
  NativeTouchNode,
} from "../../../../dist/core/index.js";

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

  await it("gives the press on a box that waits for a drag to the first button around it", () => {
    const [box, button, outer] = [createBox({ touchAction: "none" }), createBox(), createBox()];
    const touch = touchOf(box.box);
    assert.equal(touch.takePress(button.box), false, "it has got the finger itself");
    touch.passPress();
    touch.enter(button.box);
    assert.equal(touch.takePress(button.box), true);
    assert.equal(touch.takePress(outer.box), false);

    touch.capture(box.box);
    assert.equal(touch.isPressOf(button.box), true, "nothing has moved yet");
    touch.move(at(120, 100));
    touch.release(box.box);
    assert.equal(touch.isPressOf(button.box), false, "a drag is no press");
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

/** A `Pressable` of 100 × 50 px at (10, 20), and a finger on a box inside of it. */
function createButton(isDisabled = false): {
  readonly calls: string[];
  readonly press: NativePressController;
  readonly touchBox: () => NativeTouchController;
} {
  const calls: string[] = [];
  const hears = (name: string) => (): void => {
    calls.push(name);
  };
  const press = new NativePressController();
  press.attachNode({
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 100, height: 50 }),
  });
  press.syncActions({
    onPress: isDisabled ? undefined : hears("press"),
    onPressIn: hears("in"),
    onPressOut: hears("out"),
  });
  return {
    calls,
    press,
    touchBox: () => {
      const nativeEvent = at(20, 30);
      const touch = NativeTouchController.open(nativeEvent, nativeEvent);
      touch.enter({ touchAction: "none" });
      touch.passPress();
      press.handlers.onTouchStart({ nativeEvent });
      return touch;
    },
  };
}

await describe("core NativePressController", async () => {
  await it("presses a button for a box inside of it that has got the finger", () => {
    const { calls, press, touchBox } = createButton();
    touchBox();
    press.handlers.onTouchMove({ nativeEvent: at(21, 30) });
    assert.deepEqual(calls, ["in"]);
    press.handlers.onTouchEnd({ nativeEvent: at(21, 30) });
    assert.deepEqual(calls, ["in", "out", "press"]);
  });

  await it("leaves the presses that React Native reports to the button itself", () => {
    const { calls, press } = createButton();
    press.handlers.onTouchStart({ nativeEvent: at(20, 30) });
    press.handlers.onTouchEnd({ nativeEvent: at(20, 30) });
    assert.equal(calls.length, 0);
  });

  await it("is not pressed by a finger that leaves it, drags, or scrolls", () => {
    const { calls, press, touchBox } = createButton();
    touchBox();
    press.handlers.onTouchMove({ nativeEvent: at(20, 200) });
    assert.deepEqual(calls, ["in", "out"]);
    press.handlers.onTouchMove({ nativeEvent: at(20, 30) });
    press.handlers.onTouchEnd({ nativeEvent: at(20, 200) });
    assert.deepEqual(calls.splice(0), ["in", "out", "in", "out"]);

    const touch = touchBox();
    touch.capture({});
    touch.move(at(40, 30));
    press.handlers.onTouchMove({ nativeEvent: at(40, 30) });
    press.handlers.onTouchEnd({ nativeEvent: at(40, 30) });
    assert.deepEqual(calls.splice(0), ["in", "out"]);

    press.cancelTouch(touchBox());
    press.handlers.onTouchEnd({ nativeEvent: at(20, 30) });
    touchBox();
    press.handlers.onTouchCancel();
    press.handlers.onTouchEnd({ nativeEvent: at(20, 30) });
    assert.deepEqual(calls, ["in", "out", "in", "out"]);
  });

  await it("leaves the press to the button around it while it is disabled", () => {
    const { calls, touchBox } = createButton(true);
    const around = {};
    assert.equal(touchBox().takePress(around), true);
    assert.equal(calls.length, 0);
  });

  await it("does what the button does after its last render", () => {
    const calls: string[] = [];
    const presses: NativePress[] = [];
    const useProbe = (actions: NativePressActions): null => {
      presses.push(useNativePress(actions));
      return null;
    };
    const draw = (name: string) =>
      createElement(useProbe, {
        onPress: () => {
          calls.push(name);
        },
      });
    const tree = DomTestController.renderWeb(draw("first"));
    try {
      tree.rerender(draw("second"));
      const [press, next] = presses;
      assert.ok(press !== undefined && press === next, "the handlers stay the same");
      const nativeEvent = at(20, 30);
      NativeTouchController.open(nativeEvent, nativeEvent).passPress();
      press.handlers.onTouchStart({ nativeEvent });
      press.handlers.onTouchEnd({ nativeEvent });
      assert.deepEqual(calls, ["second"]);
    } finally {
      tree.unmount();
    }
  });
});
