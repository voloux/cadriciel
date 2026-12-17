import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../../dist/hooks/use-double-tap/index.js";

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

type DoubleTapSnapshot = ReturnType<typeof useDoubleTap>;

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

await describe("useDoubleTap", async () => {
  await it("detects left/center/right zones, single-tap fallback, and config disable", async () => {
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

      // Center zone double-tap
      act(() => {
        snapshot?.handleTap({ clientX: 150, clientY: 50, currentTarget: rectTarget });
        snapshot?.handleTap({ clientX: 152, clientY: 50, currentTarget: rectTarget });
      });
      assert.deepEqual(doubleTaps, ["left", "center"]);

      // Right zone double-tap
      act(() => {
        snapshot?.handleTap({ clientX: 250, clientY: 50, currentTarget: rectTarget });
        snapshot?.handleTap({ clientX: 260, clientY: 50, currentTarget: rectTarget });
      });
      assert.deepEqual(doubleTaps, ["left", "center", "right"]);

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
      assert.deepEqual(doubleTaps, ["left", "center", "right"]);
    } finally {
      view.unmount();
    }
  });
});
