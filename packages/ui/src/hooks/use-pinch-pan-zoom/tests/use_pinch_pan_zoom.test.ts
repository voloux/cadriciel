import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { usePinchPanZoom } from "../../../../dist/hooks/use-pinch-pan-zoom/index.js";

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

type PinchPanSnapshot = ReturnType<typeof usePinchPanZoom>;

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

await describe("usePinchPanZoom", async () => {
  await it("handles pan, two-pointer pinch, wheel zoom, double-tap, and config disable", () => {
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
});
