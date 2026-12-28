import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useSwipeGesture } from "../../../../dist/hooks/use-swipe-gesture/index.js";

import type { VolouxConfig } from "@voloux/ui/config";

function createTestConfig(overrides: Partial<VolouxConfig> = {}): VolouxConfig {
  return {
    version: "1.0",
    preset: "flat",
    palette: { brand: "#2563eb", neutral: "#64748b" },
    typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 8 },
    ...overrides,
  };
}

async function waitMs(ms: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function attachMockVibrate(): {
  readonly calls: Array<number | readonly number[]>;
  readonly restore: () => void;
} {
  const calls: Array<number | readonly number[]> = [];
  const target = globalThis.navigator;
  const originalDescriptor = Object.getOwnPropertyDescriptor(target, "vibrate");
  const mockVibrate = (pattern: number | readonly number[]): boolean => {
    calls.push(pattern);
    return true;
  };

  Object.defineProperty(target, "vibrate", {
    configurable: true,
    writable: true,
    value: mockVibrate,
  });

  const restore = (): void => {
    if (originalDescriptor !== undefined) {
      Object.defineProperty(target, "vibrate", originalDescriptor);
    } else {
      Reflect.deleteProperty(target, "vibrate");
    }
  };

  return { calls, restore };
}

type SwipeSnapshot = ReturnType<typeof useSwipeGesture>;

function useSwipeProbe(props: {
  readonly axis: "horizontal" | "vertical";
  readonly thresholdPx?: number | undefined;
  readonly allowPositive?: boolean | undefined;
  readonly allowNegative?: boolean | undefined;
  readonly onSwipeMove?: ((offsetPx: number, progress: number) => void) | undefined;
  readonly onSwipeCommit?: ((direction: -1 | 1) => void) | undefined;
  readonly onSwipeCancel?: (() => void) | undefined;
  readonly onCapture: (value: SwipeSnapshot) => void;
}): null {
  const value = useSwipeGesture({
    axis: props.axis,
    thresholdPx: props.thresholdPx,
    allowPositive: props.allowPositive,
    allowNegative: props.allowNegative,
    onSwipeMove: props.onSwipeMove,
    onSwipeCommit: props.onSwipeCommit,
    onSwipeCancel: props.onSwipeCancel,
  });
  props.onCapture(value);
  return null;
}

/** What the hook returns in a page of that direction. */
function readSwipe(
  direction: "ltr" | "rtl",
  props: Partial<Parameters<typeof useSwipeProbe>[0]>,
  enabled = true,
): SwipeSnapshot {
  let snapshot: SwipeSnapshot | undefined;
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      {
        config: createTestConfig({ layout: { direction }, interaction: { gestures: { enabled } } }),
      },
      createElement(useSwipeProbe, {
        axis: "horizontal",
        onCapture: (value) => {
          snapshot = value;
        },
        ...props,
      }),
    ),
  );
  view.unmount();
  assert.ok(snapshot !== undefined);
  return snapshot;
}

await describe("useSwipeGesture", async () => {
  await it("commits horizontal swipes, honors RTL, and disables when gestures.enabled is false", () => {
    let snapshot: SwipeSnapshot | undefined;
    const commits: Array<-1 | 1> = [];
    let cancels = 0;

    const onCapture = (value: SwipeSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: {
              haptics: "standard",
              gestures: { enabled: true, swipeThresholdPx: 50, rubberBand: true },
            },
          }),
        },
        createElement(useSwipeProbe, {
          axis: "horizontal",
          onSwipeCommit: (dir) => {
            commits.push(dir);
          },
          onSwipeCancel: () => {
            cancels += 1;
          },
          onCapture,
        }),
      ),
    );
    const vibrateMock = attachMockVibrate();

    try {
      assert.ok(snapshot !== undefined);
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 1,
          clientX: 100,
          clientY: 50,
          timeStamp: 10,
        });
        snapshot?.handlers.onPointerMove({
          pointerId: 1,
          clientX: 170,
          clientY: 52,
          timeStamp: 40,
        });
      });

      assert.equal(snapshot.isSwiping, true);
      assert.equal(snapshot.direction, 1);
      assert.ok(snapshot.offsetPx >= 50);
      assert.ok(vibrateMock.calls.length > 0);

      act(() => {
        snapshot?.handlers.onPointerUp({ pointerId: 1, clientX: 170, clientY: 52, timeStamp: 50 });
      });

      assert.deepEqual(commits, [1]);
      assert.equal(snapshot.isSwiping, false);
      assert.equal(snapshot.offsetPx, 0);

      // Short swipe cancels
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 2,
          clientX: 100,
          clientY: 50,
          timeStamp: 100,
        });
        snapshot?.handlers.onPointerMove({
          pointerId: 2,
          clientX: 112,
          clientY: 50,
          timeStamp: 300,
        });
        snapshot?.handlers.onPointerUp({ pointerId: 2, clientX: 112, clientY: 50, timeStamp: 350 });
      });
      assert.equal(cancels, 1);

      // Disabled via config
      view.rerender(
        createElement(
          VolouxProvider,
          { config: createTestConfig({ interaction: { gestures: { enabled: false } } }) },
          createElement(useSwipeProbe, {
            axis: "horizontal",
            onSwipeCommit: (dir) => {
              commits.push(dir);
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 3, clientX: 0, clientY: 0, timeStamp: 10 });
        snapshot?.handlers.onPointerMove({ pointerId: 3, clientX: 120, clientY: 0, timeStamp: 20 });
        snapshot?.handlers.onPointerUp({ pointerId: 3, clientX: 120, clientY: 0, timeStamp: 30 });
      });
      assert.deepEqual(commits, [1]);
      assert.equal(snapshot.isSwiping, false);
    } finally {
      vibrateMock.restore();
      view.unmount();
    }
  });

  await it("captures the pointer only once the axis locks, never on taps or off-axis drags", async () => {
    let snapshot: SwipeSnapshot | undefined;
    let cancels = 0;
    const captured: number[] = [];
    const released: number[] = [];
    const target = {
      setPointerCapture: (pointerId: number): void => {
        captured.push(pointerId);
      },
      hasPointerCapture: (pointerId: number): boolean =>
        captured.includes(pointerId) && !released.includes(pointerId),
      releasePointerCapture: (pointerId: number): void => {
        released.push(pointerId);
      },
    };

    const onCapture = (value: SwipeSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: { gestures: { enabled: true, swipeThresholdPx: 50 } },
          }),
        },
        createElement(useSwipeProbe, {
          axis: "horizontal",
          onSwipeCancel: () => {
            cancels += 1;
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);

      // Tap: pointerdown must not capture, or the click is retargeted away from child buttons
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 11,
          clientX: 100,
          clientY: 50,
          timeStamp: 10,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, []);
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 11,
          clientX: 103,
          clientY: 50,
          timeStamp: 20,
          currentTarget: target,
        });
        snapshot?.handlers.onPointerUp({
          pointerId: 11,
          clientX: 103,
          clientY: 50,
          timeStamp: 30,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, []);
      assert.deepEqual(released, []);
      assert.equal(cancels, 0);

      // Off-axis (vertical) drag on a horizontal swipe is never captured
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 12,
          clientX: 100,
          clientY: 50,
          timeStamp: 40,
          currentTarget: target,
        });
        snapshot?.handlers.onPointerMove({
          pointerId: 12,
          clientX: 102,
          clientY: 90,
          timeStamp: 60,
          currentTarget: target,
        });
        snapshot?.handlers.onPointerUp({
          pointerId: 12,
          clientX: 102,
          clientY: 90,
          timeStamp: 70,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, []);
      assert.equal(snapshot.isSwiping, false);

      // On-axis drag: captured exactly once, at the move that locks the axis
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 13,
          clientX: 100,
          clientY: 50,
          timeStamp: 100,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, []);
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 13,
          clientX: 112,
          clientY: 51,
          timeStamp: 120,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, [13]);
      assert.equal(snapshot.isSwiping, true);
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 13,
          clientX: 130,
          clientY: 51,
          timeStamp: 400,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, [13]);
      act(() => {
        snapshot?.handlers.onPointerUp({
          pointerId: 13,
          clientX: 130,
          clientY: 51,
          timeStamp: 700,
          currentTarget: target,
        });
      });
      assert.deepEqual(released, [13]);
      assert.equal(cancels, 1);

      // Uncaptured pointer released outside the element (pointerup only reaches the document):
      // the stale gesture is dropped, so later hover moves of that pointer do not swipe
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 14,
          clientX: 100,
          clientY: 50,
          timeStamp: 800,
          currentTarget: target,
        });
      });
      await act(async () => {
        globalThis.document.dispatchEvent(
          new PointerEvent("pointerup", { pointerId: 14, bubbles: true }),
        );
        await waitMs(10);
      });
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 14,
          clientX: 180,
          clientY: 50,
          timeStamp: 900,
          currentTarget: target,
        });
      });
      assert.equal(snapshot.isSwiping, false);
      assert.equal(snapshot.offsetPx, 0);
      assert.deepEqual(captured, [13]);
    } finally {
      view.unmount();
    }
  });

  await it("stays where it is while a finger scrolls something inside of it", () => {
    const offsets: number[] = [];
    let snapshot: SwipeSnapshot | undefined;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement(useSwipeProbe, {
          axis: "vertical",
          allowNegative: false,
          onSwipeMove: (offsetPx) => {
            offsets.push(offsetPx);
          },
          onCapture: (value) => {
            snapshot = value;
          },
        }),
      ),
    );
    try {
      const dialog = document.createElement("div");
      const area = document.createElement("div");
      area.style.overflowY = "auto";
      dialog.append(area);
      document.body.append(dialog);
      let scrollTop = 0;
      Object.defineProperties(area, {
        clientHeight: { value: 100 },
        scrollHeight: { value: 300 },
        scrollTop: { get: () => scrollTop },
      });
      const drag = (toY: number, pointerType = "touch"): number => {
        offsets.length = 0;
        const send = (clientY: number): object => ({
          clientX: 20,
          clientY,
          composedPath: () => [area, dialog, document.body],
          currentTarget: dialog,
          pointerId: 1,
          pointerType,
          buttons: 1,
        });
        act(() => {
          const { onPointerDown, onPointerMove, onPointerUp } = snapshot?.handlers ?? {};
          const [start, end] = [send(100), send(toY)].map((event) => ({
            clientX: 20,
            clientY: 0,
            ...event,
          }));
          assert.ok(start !== undefined && end !== undefined);
          onPointerDown?.(start);
          onPointerMove?.(end);
          onPointerUp?.(end);
        });
        return offsets.length;
      };
      assert.equal(drag(60), 0, "the finger scrolls down");
      assert.equal(drag(140), 1, "nothing is above, so that the dialog moves");
      assert.equal(drag(60, "mouse"), 1, "a mouse does not scroll");
      scrollTop = 200;
      assert.equal(drag(140), 0, "the finger scrolls back");
      assert.equal(drag(60), 0, "the browser shows the end of the content");
      dialog.remove();
    } finally {
      view.unmount();
    }
  });

  await it("tells the element which swipes and touches it handles", () => {
    assert.deepEqual(readSwipe("ltr", {}).swipeDirections, ["left", "right"]);
    assert.deepEqual(readSwipe("ltr", { allowNegative: false }).swipeDirections, ["right"]);
    assert.deepEqual(readSwipe("rtl", { allowNegative: false }).swipeDirections, ["left"]);
    const vertical = readSwipe("rtl", { axis: "vertical", allowNegative: false });
    assert.deepEqual(vertical.swipeDirections, ["down"]);
    assert.equal(vertical.touchAction, "pan-x pinch-zoom");
    assert.equal(readSwipe("ltr", {}).touchAction, "pan-y pinch-zoom");
    const disabled = readSwipe("ltr", {}, false);
    assert.equal(disabled.swipeDirections, undefined);
    assert.equal(disabled.touchAction, undefined);
  });

  await it("forgets a press whose release it never saw", () => {
    let snapshot: SwipeSnapshot | undefined;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement(useSwipeProbe, {
          axis: "horizontal",
          onCapture: (value) => {
            snapshot = value;
          },
        }),
      ),
    );
    try {
      const mouse = { pointerId: 1, pointerType: "mouse", clientY: 0 };
      act(() => {
        snapshot?.handlers.onPointerDown({ ...mouse, clientX: 0, buttons: 1 });
        snapshot?.handlers.onPointerMove({ ...mouse, clientX: 5, buttons: 0 });
        snapshot?.handlers.onPointerMove({ ...mouse, clientX: 60, buttons: 0 });
      });
      assert.equal(snapshot?.isSwiping, false);
    } finally {
      view.unmount();
    }
  });
});
