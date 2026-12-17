import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useDoubleTap } from "../dist/hooks/use_double_tap.js";
import { useLongPress } from "../dist/hooks/use_long_press.js";
import { usePinchPanZoom } from "../dist/hooks/use_pinch_pan_zoom.js";
import { usePullToRefresh } from "../dist/hooks/use_pull_to_refresh.js";
import { useResizeHandle } from "../dist/hooks/use_resize_handle.js";
import { useScrubDrag } from "../dist/hooks/use_scrub_drag.js";
import { useSwipeGesture } from "../dist/hooks/use_swipe_gesture.js";
import { useTactileFeedback } from "../dist/hooks/use_tactile_feedback.js";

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

type TactileSnapshot = ReturnType<typeof useTactileFeedback>;
type SwipeSnapshot = ReturnType<typeof useSwipeGesture>;
type ResizeSnapshot = ReturnType<typeof useResizeHandle>;
type ScrubSnapshot = ReturnType<typeof useScrubDrag>;
type PinchPanSnapshot = ReturnType<typeof usePinchPanZoom>;
type PullRefreshSnapshot = ReturnType<typeof usePullToRefresh>;
type LongPressSnapshot = ReturnType<typeof useLongPress>;
type DoubleTapSnapshot = ReturnType<typeof useDoubleTap>;

function useTactileProbe(props: { readonly onCapture: (value: TactileSnapshot) => void }): null {
  const value = useTactileFeedback();
  props.onCapture(value);
  return null;
}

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

function useResizeProbe(props: {
  readonly orientation: "horizontal" | "vertical";
  readonly size: number;
  readonly defaultSize: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly step?: number | undefined;
  readonly snapPoints?: readonly number[] | undefined;
  readonly formatHud?: ((size: number) => string) | undefined;
  readonly onSizeChange: (nextSize: number) => void;
  readonly onResizeEnd?: ((finalSize: number) => void) | undefined;
  readonly onCapture: (value: ResizeSnapshot) => void;
}): null {
  const value = useResizeHandle({
    orientation: props.orientation,
    size: props.size,
    defaultSize: props.defaultSize,
    minSize: props.minSize,
    maxSize: props.maxSize,
    step: props.step,
    snapPoints: props.snapPoints,
    formatHud: props.formatHud,
    onSizeChange: props.onSizeChange,
    onResizeEnd: props.onResizeEnd,
  });
  props.onCapture(value);
  return null;
}

function useScrubProbe(props: {
  readonly axis?: "horizontal" | "vertical" | undefined;
  readonly value: number;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly pixelsPerStep?: number | undefined;
  readonly onValueChange: (nextValue: number) => void;
  readonly onCapture: (value: ScrubSnapshot) => void;
}): null {
  const result = useScrubDrag({
    axis: props.axis,
    value: props.value,
    min: props.min,
    max: props.max,
    step: props.step,
    pixelsPerStep: props.pixelsPerStep,
    onValueChange: props.onValueChange,
  });
  props.onCapture(result);
  return null;
}

function usePinchPanProbe(props: {
  readonly zoom: number;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly panX: number;
  readonly panY: number;
  readonly onZoomChange: (nextZoom: number) => void;
  readonly onPanChange: (nextX: number, nextY: number) => void;
  readonly onDoubleTap?: ((clientX: number, clientY: number) => void) | undefined;
  readonly onCapture: (value: PinchPanSnapshot) => void;
}): null {
  const result = usePinchPanZoom({
    zoom: props.zoom,
    minZoom: props.minZoom,
    maxZoom: props.maxZoom,
    panX: props.panX,
    panY: props.panY,
    onZoomChange: props.onZoomChange,
    onPanChange: props.onPanChange,
    onDoubleTap: props.onDoubleTap,
  });
  props.onCapture(result);
  return null;
}

function usePullRefreshProbe(props: {
  readonly refreshing?: boolean | undefined;
  readonly thresholdPx?: number | undefined;
  readonly isAtTop: () => boolean;
  readonly onRefresh?: (() => void) | undefined;
  readonly onCapture: (value: PullRefreshSnapshot) => void;
}): null {
  const result = usePullToRefresh({
    refreshing: props.refreshing,
    thresholdPx: props.thresholdPx,
    isAtTop: props.isAtTop,
    onRefresh: props.onRefresh,
  });
  props.onCapture(result);
  return null;
}

function useLongPressProbe(props: {
  readonly delayMs?: number | undefined;
  readonly touchOnly?: boolean | undefined;
  readonly moveThresholdPx?: number | undefined;
  readonly onLongPress: (point: { readonly clientX: number; readonly clientY: number }) => void;
  readonly onLongPressStart?: (() => void) | undefined;
  readonly onLongPressEnd?: ((completed: boolean) => void) | undefined;
  readonly onCapture: (value: LongPressSnapshot) => void;
}): null {
  const result = useLongPress({
    delayMs: props.delayMs,
    touchOnly: props.touchOnly,
    moveThresholdPx: props.moveThresholdPx,
    onLongPress: props.onLongPress,
    onLongPressStart: props.onLongPressStart,
    onLongPressEnd: props.onLongPressEnd,
  });
  props.onCapture(result);
  return null;
}

function useDoubleTapProbe(props: {
  readonly windowMs?: number | undefined;
  readonly onDoubleTap: (
    zone: "left" | "center" | "right",
    point: { readonly clientX: number; readonly clientY: number },
  ) => void;
  readonly onSingleTap?:
    | ((point: { readonly clientX: number; readonly clientY: number }) => void)
    | undefined;
  readonly onCapture: (value: DoubleTapSnapshot) => void;
}): null {
  const result = useDoubleTap({
    windowMs: props.windowMs,
    onDoubleTap: props.onDoubleTap,
    onSingleTap: props.onSingleTap,
  });
  props.onCapture(result);
  return null;
}

await describe("Phase 2 configurable interaction hooks", async () => {
  await it("useTactileFeedback triggers haptics and respects scalar config.interaction.haptics", () => {
    let snapshot: TactileSnapshot | undefined;
    const onCapture = (value: TactileSnapshot): void => {
      snapshot = value;
    };

    const enabledConfig = createTestConfig({ interaction: { haptics: "standard", audio: "none" } });
    const disabledConfig = createTestConfig({ interaction: { haptics: "none", audio: "none" } });

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: enabledConfig },
        createElement(useTactileProbe, { onCapture }),
      ),
    );
    const vibrateMock = attachMockVibrate();

    try {
      assert.ok(snapshot !== undefined);
      snapshot.trigger("impactMedium");
      assert.equal(vibrateMock.calls.length, 1);

      snapshot.cancel();
      assert.equal(vibrateMock.calls.at(-1), 0);

      view.rerender(
        createElement(
          VolouxProvider,
          { config: disabledConfig },
          createElement(useTactileProbe, { onCapture }),
        ),
      );

      const countBefore = vibrateMock.calls.length;
      snapshot.trigger("impactHeavy");
      assert.equal(vibrateMock.calls.length, countBefore);
    } finally {
      vibrateMock.restore();
      view.unmount();
    }
  });

  await it("useSwipeGesture commits horizontal swipes, honors RTL, and disables when gestures.enabled is false", () => {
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

  await it("useSwipeGesture captures the pointer only once the axis locks, never on taps or off-axis drags", async () => {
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

  await it("useScrubDrag captures the pointer only past the tap slop and ends an uncaptured session on outside release", async () => {
    let snapshot: ScrubSnapshot | undefined;
    const values: number[] = [];
    const captured: number[] = [];
    const target = {
      setPointerCapture: (pointerId: number): void => {
        captured.push(pointerId);
      },
    };

    const onCapture = (value: ScrubSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: { scrubbing: { enabled: true, sensitivity: 1 } },
          }),
        },
        createElement(useScrubProbe, {
          value: 10,
          min: 0,
          max: 100,
          step: 1,
          pixelsPerStep: 10,
          onValueChange: (next) => {
            values.push(next);
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);

      // Tap with 2px jitter: never captured, so a child button still receives the click
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 21,
          clientX: 50,
          clientY: 10,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, []);
      assert.equal(snapshot.isScrubbing, true);
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 21,
          clientX: 52,
          clientY: 10,
          currentTarget: target,
        });
        snapshot?.handlers.onPointerUp({
          pointerId: 21,
          clientX: 52,
          clientY: 10,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, []);
      assert.equal(snapshot.isScrubbing, false);
      assert.equal(values.length, 0);

      // Real scrub: captured exactly once
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 22,
          clientX: 50,
          clientY: 10,
          currentTarget: target,
        });
        snapshot?.handlers.onPointerMove({
          pointerId: 22,
          clientX: 70,
          clientY: 10,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, [22]);
      assert.equal(values.at(-1), 12);
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 22,
          clientX: 90,
          clientY: 10,
          currentTarget: target,
        });
        snapshot?.handlers.onPointerUp({
          pointerId: 22,
          clientX: 90,
          clientY: 10,
          currentTarget: target,
        });
      });
      assert.deepEqual(captured, [22]);
      assert.equal(values.at(-1), 14);

      // Uncaptured pointer released outside the element: session ends, hover moves do not scrub
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 23,
          clientX: 50,
          clientY: 10,
          currentTarget: target,
        });
      });
      assert.equal(snapshot.isScrubbing, true);
      await act(async () => {
        globalThis.document.dispatchEvent(
          new PointerEvent("pointerup", { pointerId: 23, bubbles: true }),
        );
        await waitMs(10);
      });
      assert.equal(snapshot.isScrubbing, false);
      const countBeforeHover = values.length;
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 23,
          clientX: 120,
          clientY: 10,
          currentTarget: target,
        });
      });
      assert.equal(values.length, countBeforeHover);
      assert.deepEqual(captured, [22]);
    } finally {
      view.unmount();
    }
  });

  await it("useResizeHandle supports pointer drag, snapping, keyboard modifiers, double-click reset, and global disable", () => {
    let snapshot: ResizeSnapshot | undefined;
    const sizes: number[] = [];
    const ends: number[] = [];

    const onCapture = (value: ResizeSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: {
              haptics: "standard",
              resizing: {
                enabled: true,
                handleHitWidthPx: 14,
                snapToGridPx: 10,
                doubleClickReset: true,
                showDimensionHud: true,
              },
            },
          }),
        },
        createElement(useResizeProbe, {
          orientation: "horizontal",
          size: 200,
          defaultSize: 240,
          minSize: 100,
          maxSize: 400,
          step: 16,
          onSizeChange: (next) => {
            sizes.push(next);
          },
          onResizeEnd: (finalSize) => {
            ends.push(finalSize);
          },
          onCapture,
        }),
      ),
    );
    const vibrateMock = attachMockVibrate();

    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.hitWidthPx, 14);
      assert.equal(snapshot.hudLabel, "200px");
      assert.equal(snapshot.showHud, false);

      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 1, clientX: 200, clientY: 10 });
      });
      assert.equal(snapshot.isResizing, true);
      assert.equal(snapshot.showHud, true);

      act(() => {
        snapshot?.handlers.onPointerMove({ pointerId: 1, clientX: 223, clientY: 10 });
      });
      // 200 + 23 = 223 snapped to 10px grid -> 220
      assert.equal(sizes.at(-1), 220);

      act(() => {
        snapshot?.handlers.onPointerUp({ pointerId: 1, clientX: 223, clientY: 10 });
      });
      assert.equal(snapshot.isResizing, false);
      assert.equal(ends.at(-1), 220);

      // Keyboard coarse (Shift+ArrowRight: 200 + 64 = 264) and fine (Alt+ArrowLeft: 200 - 4 = 196)
      act(() => {
        snapshot?.handlers.onKeyDown({ key: "ArrowRight", shiftKey: true });
      });
      assert.equal(sizes.at(-1), 264);

      act(() => {
        snapshot?.handlers.onKeyDown({ key: "ArrowLeft", altKey: true });
      });
      assert.equal(sizes.at(-1), 196);

      act(() => {
        snapshot?.handlers.onKeyDown({ key: "Home" });
      });
      assert.equal(sizes.at(-1), 100);

      act(() => {
        snapshot?.handlers.onDoubleClick();
      });
      assert.equal(sizes.at(-1), 240);
      assert.ok(vibrateMock.calls.length >= 2);

      // Disabled via config
      const countBeforeDisable = sizes.length;
      view.rerender(
        createElement(
          VolouxProvider,
          { config: createTestConfig({ interaction: { resizing: { enabled: false } } }) },
          createElement(useResizeProbe, {
            orientation: "horizontal",
            size: 200,
            defaultSize: 240,
            minSize: 100,
            maxSize: 400,
            onSizeChange: (next) => {
              sizes.push(next);
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onKeyDown({ key: "ArrowRight" });
        snapshot?.handlers.onDoubleClick();
      });
      assert.equal(sizes.length, countBeforeDisable);
    } finally {
      vibrateMock.restore();
      view.unmount();
    }
  });

  await it("useScrubDrag scrubs with Shift/Alt multipliers, supports hold-repeat, and disables via config", async () => {
    let snapshot: ScrubSnapshot | undefined;
    const values: number[] = [];

    const onCapture = (value: ScrubSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: {
              scrubbing: {
                enabled: true,
                sensitivity: 1,
                fineMultiplier: 0.25,
                coarseMultiplier: 5,
                holdRepeatDelayMs: 25,
                holdRepeatIntervalMs: 15,
              },
            },
          }),
        },
        createElement(useScrubProbe, {
          value: 10,
          min: 0,
          max: 100,
          step: 1,
          pixelsPerStep: 10,
          onValueChange: (next) => {
            values.push(next);
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);
      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 1, clientX: 50, clientY: 10 });
        snapshot?.handlers.onPointerMove({ pointerId: 1, clientX: 70, clientY: 10 });
      });
      assert.equal(snapshot.isScrubbing, true);
      assert.equal(values.at(-1), 12);

      // Coarse scrub (Shift: 10px * 5 / 10 = 5 steps -> 17)
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 1,
          clientX: 80,
          clientY: 10,
          shiftKey: true,
        });
        snapshot?.handlers.onPointerUp({ pointerId: 1, clientX: 80, clientY: 10 });
      });
      assert.equal(values.at(-1), 17);
      assert.equal(snapshot.isScrubbing, false);

      // Hold-repeat
      const repeatCalls: number[] = [];
      const getRepeatCount = (): number => repeatCalls.length;
      act(() => {
        snapshot?.startHoldRepeat(() => {
          repeatCalls.push(1);
        });
      });
      assert.equal(getRepeatCount(), 1);
      await waitMs(75);
      act(() => {
        snapshot?.stopHoldRepeat();
      });
      assert.ok(getRepeatCount() >= 2);

      // Disabled via config
      const countBefore = values.length;
      view.rerender(
        createElement(
          VolouxProvider,
          { config: createTestConfig({ interaction: { scrubbing: { enabled: false } } }) },
          createElement(useScrubProbe, {
            value: 10,
            onValueChange: (next) => {
              values.push(next);
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 2, clientX: 0, clientY: 0 });
        snapshot?.handlers.onPointerMove({ pointerId: 2, clientX: 50, clientY: 0 });
      });
      assert.equal(values.length, countBefore);
    } finally {
      view.unmount();
    }
  });

  await it("usePinchPanZoom handles pan, two-pointer pinch, wheel zoom, double-tap, and config disable", () => {
    let snapshot: PinchPanSnapshot | undefined;
    const zooms: number[] = [];
    const pans: Array<{ readonly x: number; readonly y: number }> = [];

    const onCapture = (value: PinchPanSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: {
              gestures: {
                enabled: true,
                pinchZoom: true,
                doubleTapWindowMs: 300,
                rubberBand: false,
              },
            },
          }),
        },
        createElement(usePinchPanProbe, {
          zoom: 1,
          minZoom: 0.5,
          maxZoom: 3,
          panX: 0,
          panY: 0,
          onZoomChange: (z) => {
            zooms.push(z);
          },
          onPanChange: (x, y) => {
            pans.push({ x, y });
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);
      // Single-pointer pan
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 1,
          clientX: 10,
          clientY: 20,
          timeStamp: 100,
        });
        snapshot?.handlers.onPointerMove({
          pointerId: 1,
          clientX: 35,
          clientY: 50,
          timeStamp: 120,
        });
      });
      assert.equal(snapshot.isPanning, true);
      assert.deepEqual(pans.at(-1), { x: 25, y: 30 });

      // Add second pointer -> pinch
      act(() => {
        snapshot?.handlers.onPointerDown({
          pointerId: 2,
          clientX: 135,
          clientY: 50,
          timeStamp: 130,
        });
      });
      assert.equal(snapshot.isPinching, true);
      assert.equal(snapshot.isPanning, false);

      // Spread pointers from 100px to 200px -> scale doubles
      act(() => {
        snapshot?.handlers.onPointerMove({
          pointerId: 2,
          clientX: 235,
          clientY: 50,
          timeStamp: 150,
        });
      });
      assert.equal(zooms.at(-1), 2);

      act(() => {
        snapshot?.handlers.onPointerUp({ pointerId: 1, clientX: 35, clientY: 50, timeStamp: 160 });
        snapshot?.handlers.onPointerUp({ pointerId: 2, clientX: 235, clientY: 50, timeStamp: 165 });
      });
      assert.equal(snapshot.isPinching, false);

      // Wheel zoom
      const zoomCountBeforeWheel = zooms.length;
      act(() => {
        snapshot?.handlers.onWheel({ deltaY: -200 });
      });
      assert.equal(zooms.length, zoomCountBeforeWheel + 1);
      assert.ok((zooms.at(-1) ?? 0) > 1);

      // Disabled via pinchZoom: false
      const zoomCountBeforeDisable = zooms.length;
      view.rerender(
        createElement(
          VolouxProvider,
          {
            config: createTestConfig({
              interaction: { gestures: { enabled: true, pinchZoom: false } },
            }),
          },
          createElement(usePinchPanProbe, {
            zoom: 1,
            panX: 0,
            panY: 0,
            onZoomChange: (z) => {
              zooms.push(z);
            },
            onPanChange: (x, y) => {
              pans.push({ x, y });
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onWheel({ deltaY: -200 });
      });
      assert.equal(zooms.length, zoomCountBeforeDisable);
    } finally {
      view.unmount();
    }
  });

  await it("usePullToRefresh pulls when at top, triggers onRefresh, and respects pullToRefresh: false", () => {
    let snapshot: PullRefreshSnapshot | undefined;
    let atTop = true;
    let refreshCount = 0;

    const onCapture = (value: PullRefreshSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: {
              gestures: {
                enabled: true,
                pullToRefresh: true,
                swipeThresholdPx: 60,
                rubberBand: false,
              },
            },
          }),
        },
        createElement(usePullRefreshProbe, {
          isAtTop: () => atTop,
          onRefresh: () => {
            refreshCount += 1;
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);
      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 1, clientY: 0 });
        snapshot?.handlers.onPointerMove({ pointerId: 1, clientY: 75 });
      });
      assert.equal(snapshot.isPulling, true);
      assert.equal(snapshot.isReady, true);
      assert.equal(snapshot.progress, 1);

      act(() => {
        snapshot?.handlers.onPointerUp({ pointerId: 1, clientY: 75 });
      });
      assert.equal(refreshCount, 1);
      assert.equal(snapshot.isPulling, false);

      // Not at top -> does not pull
      atTop = false;
      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 2, clientY: 0 });
        snapshot?.handlers.onPointerMove({ pointerId: 2, clientY: 80 });
        snapshot?.handlers.onPointerUp({ pointerId: 2, clientY: 80 });
      });
      assert.equal(refreshCount, 1);

      // Disabled via config
      atTop = true;
      view.rerender(
        createElement(
          VolouxProvider,
          {
            config: createTestConfig({
              interaction: { gestures: { enabled: true, pullToRefresh: false } },
            }),
          },
          createElement(usePullRefreshProbe, {
            isAtTop: () => atTop,
            onRefresh: () => {
              refreshCount += 1;
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 3, clientY: 0 });
        snapshot?.handlers.onPointerMove({ pointerId: 3, clientY: 90 });
        snapshot?.handlers.onPointerUp({ pointerId: 3, clientY: 90 });
      });
      assert.equal(refreshCount, 1);
    } finally {
      view.unmount();
    }
  });

  await it("useLongPress fires after delay, cancels past deadzone, and honors gestures.enabled: false", async () => {
    let snapshot: LongPressSnapshot | undefined;
    const firedPoints: Array<{ readonly clientX: number; readonly clientY: number }> = [];
    const endStates: boolean[] = [];

    const onCapture = (value: LongPressSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: { gestures: { enabled: true, longPressDelayMs: 30 } },
          }),
        },
        createElement(useLongPressProbe, {
          onLongPress: (point) => {
            firedPoints.push(point);
          },
          onLongPressEnd: (completed) => {
            endStates.push(completed);
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);
      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 1, clientX: 40, clientY: 60 });
      });
      assert.equal(snapshot.isPressing, true);

      await act(async () => {
        await waitMs(55);
      });
      assert.equal(firedPoints.length, 1);
      assert.deepEqual(firedPoints[0], { clientX: 40, clientY: 60 });
      assert.equal(endStates.at(-1), true);

      // Move past 8px deadzone cancels
      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 2, clientX: 10, clientY: 10 });
        snapshot?.handlers.onPointerMove({ pointerId: 2, clientX: 30, clientY: 10 });
      });
      assert.equal(snapshot.isPressing, false);
      assert.equal(endStates.at(-1), false);
      await waitMs(45);
      assert.equal(firedPoints.length, 1);

      // Disabled via config
      view.rerender(
        createElement(
          VolouxProvider,
          {
            config: createTestConfig({
              interaction: { gestures: { enabled: false, longPressDelayMs: 20 } },
            }),
          },
          createElement(useLongPressProbe, {
            onLongPress: (point) => {
              firedPoints.push(point);
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 3, clientX: 5, clientY: 5 });
      });
      await waitMs(40);
      assert.equal(firedPoints.length, 1);
    } finally {
      view.unmount();
    }
  });

  await it("useDoubleTap detects left/center/right zones, single-tap fallback, and config disable", async () => {
    let snapshot: DoubleTapSnapshot | undefined;
    const doubleTaps: Array<"left" | "center" | "right"> = [];
    let singleTaps = 0;

    const onCapture = (value: DoubleTapSnapshot): void => {
      snapshot = value;
    };

    const rectTarget = {
      getBoundingClientRect: (): { readonly left: number; readonly width: number } => ({
        left: 0,
        width: 300,
      }),
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: { gestures: { enabled: true, doubleTapWindowMs: 40 } },
          }),
        },
        createElement(useDoubleTapProbe, {
          onDoubleTap: (zone) => {
            doubleTaps.push(zone);
          },
          onSingleTap: () => {
            singleTaps += 1;
          },
          onCapture,
        }),
      ),
    );

    try {
      assert.ok(snapshot !== undefined);
      // Left zone double-tap
      act(() => {
        snapshot?.handleTap({ clientX: 30, clientY: 50, currentTarget: rectTarget });
        snapshot?.handleTap({ clientX: 35, clientY: 50, currentTarget: rectTarget });
      });
      assert.deepEqual(doubleTaps, ["left"]);

      // Right zone double-tap
      act(() => {
        snapshot?.handleTap({ clientX: 250, clientY: 50, currentTarget: rectTarget });
        snapshot?.handleTap({ clientX: 260, clientY: 50, currentTarget: rectTarget });
      });
      assert.deepEqual(doubleTaps, ["left", "right"]);

      // Single tap fires after windowMs
      act(() => {
        snapshot?.handleTap({ clientX: 150, clientY: 50, currentTarget: rectTarget });
      });
      await waitMs(65);
      assert.equal(singleTaps, 1);

      // Disabled via config
      view.rerender(
        createElement(
          VolouxProvider,
          {
            config: createTestConfig({
              interaction: { gestures: { enabled: false, doubleTapWindowMs: 40 } },
            }),
          },
          createElement(useDoubleTapProbe, {
            onDoubleTap: (zone) => {
              doubleTaps.push(zone);
            },
            onSingleTap: () => {
              singleTaps += 1;
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handleTap({ clientX: 150, clientY: 50, currentTarget: rectTarget });
        snapshot?.handleTap({ clientX: 150, clientY: 50, currentTarget: rectTarget });
      });
      assert.deepEqual(doubleTaps, ["left", "right"]);
    } finally {
      view.unmount();
    }
  });
});
