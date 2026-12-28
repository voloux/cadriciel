import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useScrubDrag } from "../../../../dist/hooks/use-scrub-drag/index.js";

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

type ScrubSnapshot = ReturnType<typeof useScrubDrag>;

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

await describe("useScrubDrag", async () => {
  await it("captures the pointer only past the tap slop and ends an uncaptured session on outside release", async () => {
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

  await it("scrubs with Shift/Alt multipliers, supports hold-repeat, and disables via config", (context) => {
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
      context.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
      act(() => {
        snapshot?.startHoldRepeat(() => {
          repeatCalls.push(1);
        });
      });
      assert.equal(getRepeatCount(), 1);
      act(() => {
        context.mock.timers.tick(25);
        context.mock.timers.tick(3 * 15);
        snapshot?.stopHoldRepeat();
        context.mock.timers.tick(100);
      });
      assert.equal(getRepeatCount(), 4);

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
});
