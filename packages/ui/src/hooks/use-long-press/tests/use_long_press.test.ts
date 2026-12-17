import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useLongPress } from "../../../../dist/hooks/use-long-press/index.js";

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

type LongPressSnapshot = ReturnType<typeof useLongPress>;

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

await describe("useLongPress", async () => {
  await it("fires after delay, cancels past deadzone, and honors gestures.enabled: false", async () => {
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
});
