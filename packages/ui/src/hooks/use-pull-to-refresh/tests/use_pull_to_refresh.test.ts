import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { usePullToRefresh } from "../../../../dist/hooks/use-pull-to-refresh/index.js";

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

type PullRefreshSnapshot = ReturnType<typeof usePullToRefresh>;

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

await describe("usePullToRefresh", async () => {
  await it("pulls when at top, triggers onRefresh, and respects pullToRefresh: false", () => {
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

  await it("does not pull while a finger moves sideways", () => {
    let snapshot: PullRefreshSnapshot | undefined;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement(usePullRefreshProbe, {
          isAtTop: () => true,
          onCapture: (value) => {
            snapshot = value;
          },
        }),
      ),
    );
    try {
      assert.deepEqual(snapshot?.swipeDirections, ["down"]);
      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 1, clientX: 0, clientY: 0 });
        snapshot?.handlers.onPointerMove({ pointerId: 1, clientX: 40, clientY: 8 });
        snapshot?.handlers.onPointerMove({ pointerId: 1, clientX: 60, clientY: 90 });
      });
      assert.equal(snapshot.isPulling, false);
      assert.equal(snapshot.pullDistance, 0);
    } finally {
      view.unmount();
    }
  });
});
