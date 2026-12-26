import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativePressController } from "../../../../../dist/core/index.js";
import { NativePointerController } from "../../../../../dist/primitives/components/box/controllers/native_pointer_controller.js";
import { DragOwnershipController } from "../../../../../dist/primitives/index.web.js";

import type { NativeTouchEvent } from "../../../../../dist/core/index.js";
import type { BoxPointerEvent } from "../../../../../dist/primitives/index.web.js";

type TouchKind = "onTouchStart" | "onTouchMove" | "onTouchEnd" | "onTouchCancel";

/** A box of 100 × 50 px at (10, 20) that writes down what it hears. */
function createBox(options: Parameters<NativePointerController["syncOptions"]>[0] = {}): {
  readonly box: NativePointerController;
  readonly heard: string[];
} {
  const heard: string[] = [];
  const box = new NativePointerController();
  box.attachNode({
    measure: (onMeasure: (...values: readonly number[]) => void): void => {
      onMeasure(0, 0, 100, 50, 10, 20);
    },
  });
  box.syncOptions({
    onPointerDown: () => {
      heard.push("down");
    },
    onPointerMove: () => {
      heard.push("move");
    },
    onPointerUp: () => {
      heard.push("up");
    },
    onPointerCancel: () => {
      heard.push("cancel");
    },
    ...options,
  });
  return { box, heard };
}

interface TouchTarget {
  readonly handlers: Readonly<Record<TouchKind, (event: NativeTouchEvent) => void>>;
}

/** Sends a touch event to views, from the innermost one outward, as React Native does. */
function send(
  boxes: readonly TouchTarget[],
  kind: TouchKind,
  pageX: number,
  pageY: number,
  identifier = 0,
): void {
  const point = { identifier, pageX, pageY, timestamp: pageX };
  const event = { nativeEvent: { ...point, changedTouches: [point], targetTouches: [point] } };
  for (const box of boxes) {
    box.handlers[kind](event);
  }
}

void describe("primitives NativePointerController", async () => {
  await it("tells boxes about fingers as a browser does", () => {
    const events: BoxPointerEvent[] = [];
    const { box } = createBox({
      onPointerDown: (event) => {
        events.push(event);
      },
      onPointerUp: (event) => {
        events.push(event);
      },
    });
    send([box], "onTouchStart", 60, 45, 3);
    send([box], "onTouchEnd", 70, 45, 3);
    const [down, up] = events;
    assert.ok(down !== undefined && up !== undefined);
    assert.deepEqual([down.clientX, down.clientY], [60, 45]);
    assert.equal(down.pointerId, 3);
    assert.equal(down.pointerType, "touch");
    assert.deepEqual([down.buttons, up.buttons], [1, 0]);
    assert.equal(up.timeStamp, 70);
    const rect = down.currentTarget?.getBoundingClientRect?.();
    assert.deepEqual([rect?.left, rect?.top, rect?.width, rect?.height], [10, 20, 100, 50]);
  });

  await it("lets a finger enter a box by touching it, and leave it by letting go", () => {
    const { box, heard } = createBox();
    const hears = (name: string) => (): void => {
      heard.push(name);
    };
    box.syncOptions({
      onClick: hears("click"),
      onPointerCancel: hears("cancel"),
      onPointerDown: hears("down"),
      onPointerEnter: hears("enter"),
      onPointerLeave: hears("leave"),
      onPointerUp: hears("up"),
    });
    send([box], "onTouchStart", 20, 30);
    box.handlers.onResponderRelease();
    send([box], "onTouchEnd", 20, 30);
    assert.deepEqual(heard.splice(0), ["enter", "down", "up", "leave", "click"]);
    send([box], "onTouchStart", 20, 30);
    send([box], "onTouchCancel", 20, 30);
    assert.deepEqual(heard.splice(0), ["enter", "down", "cancel", "leave"]);

    const inner = createBox({
      onPointerDown: (event) => {
        event.stopPropagation();
      },
    });
    send([inner.box, box], "onTouchStart", 20, 30);
    assert.deepEqual(heard, ["enter"], "a box inside cannot keep it from being entered");
  });

  await it("tells the boxes around as well, unless one stops the event", () => {
    const outer = createBox();
    const inner = createBox();
    send([inner.box, outer.box], "onTouchStart", 20, 30);
    assert.deepEqual(outer.heard, ["down"]);

    const stopping = createBox({
      onPointerDown: (event) => {
        event.stopPropagation();
      },
    });
    const around = createBox();
    send([stopping.box, around.box], "onTouchStart", 20, 30);
    send([stopping.box, around.box], "onTouchMove", 40, 30);
    assert.deepEqual(around.heard, ["move"], "only this one event is stopped");
  });

  await it("follows each finger on its own", () => {
    const ids: Array<number | undefined> = [];
    const { box, heard } = createBox({
      onPointerMove: (event) => {
        ids.push(event.pointerId);
      },
    });
    send([box], "onTouchStart", 20, 30, 1);
    send([box], "onTouchStart", 80, 30, 2);
    send([box], "onTouchMove", 30, 30, 1);
    send([box], "onTouchEnd", 30, 30, 1);
    send([box], "onTouchMove", 40, 30, 1);
    send([box], "onTouchMove", 70, 30, 2);
    assert.deepEqual(ids, [1, 2]);
    assert.deepEqual(heard, ["down", "down", "up"]);
  });

  await it("clicks when the finger is released on the box, after the release", () => {
    const { box, heard } = createBox();
    const click = (toX: number): readonly string[] => {
      heard.length = 0;
      box.syncOptions({
        onClick: () => {
          heard.push("click");
        },
        onPointerUp: () => {
          heard.push("up");
        },
      });
      assert.equal(box.handlers.onStartShouldSetResponder(), true);
      send([box], "onTouchStart", 20, 30);
      send([box], "onTouchMove", toX, 30);
      box.handlers.onResponderRelease();
      send([box], "onTouchEnd", toX, 30);
      return [...heard];
    };
    assert.deepEqual(click(21), ["up", "click"]);
    assert.deepEqual(click(300), ["up"], "the finger has left the box");
  });

  await it("counts a finger that hardly moves as a click on what it can drag, but not two fingers", () => {
    let clicks = 0;
    const { box } = createBox({
      onClick: () => {
        clicks += 1;
      },
      onPointerDown: (event) => {
        event.currentTarget?.setPointerCapture?.(event.pointerId ?? 0);
      },
      touchAction: "none",
    });
    const touch = (toX: number): number => {
      clicks = 0;
      send([box], "onTouchStart", 20, 30);
      send([box], "onTouchMove", toX, 30);
      box.handlers.onResponderRelease();
      send([box], "onTouchEnd", toX, 30);
      return clicks;
    };
    assert.equal(touch(25), 1);
    assert.equal(touch(28), 0, "a drag");

    send([box], "onTouchStart", 20, 30, 1);
    send([box], "onTouchStart", 80, 30, 2);
    send([box], "onTouchEnd", 20, 30, 1);
    box.handlers.onResponderRelease();
    send([box], "onTouchEnd", 80, 30, 2);
    assert.equal(clicks, 0, "a pinch");
    assert.equal(touch(20), 1, "the next touch is one of its own");
  });

  await it("lets a container swipe away from a button in it, and keeps Android from scrolling", () => {
    const { box, heard } = createBox({
      onPointerMove: (event) => {
        event.currentTarget?.setPointerCapture?.(event.pointerId ?? 0);
      },
    });
    const inner = createBox();
    assert.equal(box.handlers.onStartShouldSetResponder(), false, "a button inside is pressed");
    send([inner.box, box], "onTouchStart", 20, 30);
    assert.equal(box.handlers.onMoveShouldSetResponder(), false);
    send([inner.box, box], "onTouchMove", 40, 30);
    assert.equal(box.handlers.onMoveShouldSetResponder(), true);
    assert.equal(box.handlers.onResponderGrant(), true);
    assert.equal(box.handlers.onResponderTerminationRequest(), false);
    send([inner.box, box], "onTouchMove", 50, 30);
    send([inner.box, box], "onTouchEnd", 50, 30);
    assert.deepEqual(inner.heard, ["down", "move", "cancel"]);
    assert.deepEqual(heard, ["down", "up"]);
    assert.equal(box.handlers.onMoveShouldSetResponder(), false);
  });

  await it("takes the finger at once where both directions are drags", () => {
    const { box } = createBox({ touchAction: "none" });
    assert.equal(box.handlers.onStartShouldSetResponder(), true);
    assert.equal(box.handlers.onResponderGrant(), true);
  });

  await it("leaves a tap to the button or clicked box around it while it waits for a drag", () => {
    const calls: string[] = [];
    const track = createBox({
      onPointerMove: (event) => {
        event.currentTarget?.setPointerCapture?.(event.pointerId ?? 0);
      },
      touchAction: "none",
    });
    const row = createBox({
      onClick: () => {
        calls.push("click");
      },
    });
    const button = new NativePressController();
    button.syncActions({
      onPress: () => {
        calls.push("press");
      },
    });
    const release = (views: readonly TouchTarget[], toX: number): readonly string[] => {
      track.box.handlers.onResponderGrant();
      send(views, "onTouchStart", 20, 30);
      send(views, "onTouchMove", toX, 30);
      track.box.handlers.onResponderRelease();
      send(views, "onTouchEnd", toX, 30);
      return calls.splice(0);
    };
    assert.deepEqual(release([track.box, button, row.box], 21), ["press"]);
    assert.deepEqual(release([track.box, row.box], 21), ["click"]);
    assert.deepEqual(release([track.box, button], 60), []);
    assert.deepEqual(release([track.box, row.box], 60), []);

    // The finger was on a button inside of the track, so React Native presses that one.
    send([track.box, row.box], "onTouchStart", 20, 30);
    send([track.box, row.box], "onTouchEnd", 20, 30);
    assert.equal(calls.length, 0);
  });

  await it("ends when the system takes the touch away", () => {
    const { box, heard } = createBox();
    send([box], "onTouchStart", 20, 30);
    send([box], "onTouchCancel", 20, 30);
    send([box], "onTouchMove", 40, 30);
    assert.deepEqual(heard, ["down", "cancel"]);
  });

  await it("gives drags to the innermost box that handles them", () => {
    const takers: string[] = [];
    const takes = (name: string) => (event: BoxPointerEvent) => {
      if (DragOwnershipController.take(event, "horizontal")) {
        takers.push(name);
      }
    };
    const outer = createBox({ onPointerDown: takes("outer") });
    const inner = createBox({ onPointerDown: takes("inner") });
    send([inner.box, outer.box], "onTouchStart", 20, 30);
    assert.deepEqual(takers.splice(0), ["inner"]);
    const slider = createBox({ touchAction: "pan-y" });
    send([slider.box, outer.box], "onTouchStart", 20, 30);
    assert.deepEqual(takers.splice(0), [], "a slider handles sideways drags itself");
    const list = createBox({ touchAction: "pan-x" });
    send([list.box, outer.box], "onTouchStart", 20, 30);
    assert.deepEqual(takers, ["outer"]);
  });
});
