import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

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
type PinchPanOptions = Parameters<typeof usePinchPanZoom>[0];

/** An element of 400 × 200 px whose middle is at (300, 200). */
const stage = {
  getBoundingClientRect: () => ({
    left: 100,
    top: 100,
    right: 500,
    bottom: 300,
    width: 400,
    height: 200,
  }),
};

interface ZoomView {
  zoom: number;
  x: number;
  y: number;
  handlers: PinchPanSnapshot["handlers"] | null;
}

function useZoomedContent(props: {
  readonly view: ZoomView;
  readonly options: Partial<PinchPanOptions>;
}): null {
  const [zoom, setZoom] = useState(props.options.zoom ?? 1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const { handlers } = usePinchPanZoom({
    maxZoom: 8,
    ...props.options,
    zoom,
    panX: pan.x,
    panY: pan.y,
    onZoomChange: setZoom,
    onPanChange: (x, y) => {
      setPan({ x, y });
    },
  });
  Object.assign(props.view, { zoom, x: pan.x, y: pan.y, handlers });
  return null;
}

/** Content that keeps its own zoom and place, and the gestures of fingers on it. */
function renderContent(options: Partial<PinchPanOptions> = {}): {
  readonly view: ZoomView;
  readonly under: (clientX: number) => number;
  readonly touch: (
    kind: "Cancel" | "Down" | "Move" | "Up",
    pointerId: number,
    clientX: number,
    timeStamp: number,
  ) => void;
  readonly wheel: (deltaY: number, clientX: number, ctrlKey?: boolean) => void;
  readonly unmount: () => void;
} {
  const view: ZoomView = { zoom: 1, x: 0, y: 0, handlers: null };
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: createTestConfig({ interaction: { gestures: { rubberBand: false } } }) },
      createElement(useZoomedContent, { view, options }),
    ),
  );
  return {
    view,
    under: (clientX) => (clientX - 300 - view.x) / view.zoom,
    touch: (kind, pointerId, clientX, timeStamp) => {
      act(() => {
        view.handlers?.[`onPointer${kind}`]({
          pointerId,
          clientX,
          clientY: 200,
          currentTarget: stage,
          timeStamp,
        });
      });
    },
    wheel: (deltaY, clientX, ctrlKey) => {
      act(() => {
        view.handlers?.onWheel({ deltaY, clientX, clientY: 200, ctrlKey, currentTarget: stage });
      });
    },
    unmount: tree.unmount,
  };
}

function assertClose(actual: number, expected: number, message?: string): void {
  assert.ok(
    Math.abs(actual - expected) < 0.01,
    `${message ?? "value"}: ${String(actual)} instead of ${String(expected)}`,
  );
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

  await it("keeps what is under the fingers or the mouse there while it zooms", () => {
    const { view, under, touch, wheel, unmount } = renderContent();
    try {
      touch("Down", 1, 340, 10);
      touch("Down", 2, 380, 20);
      touch("Move", 1, 320, 30);
      touch("Move", 2, 400, 40);
      assertClose(view.zoom, 2, "zoom");
      assertClose(under(360), 60, "the spot between the fingers");

      // Both fingers together take the content along.
      touch("Move", 1, 330, 50);
      touch("Move", 2, 410, 60);
      assertClose(view.zoom, 2, "zoom");
      assertClose(under(370), 60, "the spot between the fingers");

      // The finger that is left goes on dragging, without a jump.
      touch("Up", 2, 410, 70);
      const { x } = view;
      touch("Move", 1, 345, 80);
      assertClose(view.x, x + 15, "place");
      touch("Up", 1, 345, 300);

      const spot = under(200);
      wheel(-120, 200);
      assert.ok(view.zoom > 2);
      assertClose(under(200), spot, "the spot under the mouse");
    } finally {
      unmount();
    }
  });

  await it("follows the pinch of a trackpad, which arrives as a wheel with Ctrl", () => {
    const { view, wheel, unmount } = renderContent();
    try {
      for (let step = 0; step < 10; step += 1) {
        wheel(-10 * Math.LN2, 300, true);
      }
      assertClose(view.zoom, 2, "zoom");
      wheel(1000, 300, true);
      assertClose(view.zoom, 2 * Math.exp(-0.5), "a wheel that is turned with Ctrl");
    } finally {
      unmount();
    }
  });

  await it("keeps to the steps and the places that the content can have", () => {
    const { view, touch, unmount } = renderContent({
      snapZoom: (zoom) => 2 ** Math.round(Math.log2(zoom)),
      limitPan: ({ x, y }, zoom) => {
        const room = 200 * (zoom - 1);
        return { x: Math.max(-room, Math.min(room, x)), y: Math.max(-room, Math.min(room, y)) };
      },
    });
    try {
      touch("Down", 1, 300, 10);
      touch("Move", 1, 380, 20);
      assert.equal(view.x, 0, "there is no room at 100%");
      touch("Up", 1, 380, 400);

      touch("Down", 1, 280, 1000);
      touch("Down", 2, 320, 1010);
      touch("Move", 2, 350, 1020);
      assert.equal(view.zoom, 2, "×1.75 is nearest to ×2");
      touch("Up", 2, 350, 1030);
      touch("Move", 1, 900, 1040);
      assert.equal(view.x, 200);
      touch("Move", 1, 880, 1050);
      assert.equal(view.x, 200, "the content is still there where the finger dragged it");
      touch("Up", 1, 880, 1400);
      touch("Down", 1, 500, 2000);
      touch("Move", 1, 480, 2010);
      assert.equal(view.x, 180, "a new drag starts from the place that is shown");
    } finally {
      unmount();
    }
  });

  await it("zooms once on a double tap, at its place, and not on drags, holds, or pinches", () => {
    const { view, under, touch, unmount } = renderContent();
    const press = (clientX: number, downMs: number, upMs: number, toX = clientX): void => {
      touch("Down", 1, clientX, downMs);
      if (toX !== clientX) {
        touch("Move", 1, toX, upMs);
      }
      touch("Up", 1, toX, upMs);
    };
    try {
      press(350, 1000, 1050);
      touch("Down", 1, 352, 1150);
      assert.equal(view.zoom, 1, "the second press can still become a drag");
      touch("Up", 1, 352, 1200);
      assert.equal(view.zoom, 2);
      assertClose(under(352), 52, "the tapped spot");
      press(350, 1250, 1300);
      assert.equal(view.zoom, 2, "a third tap starts over");
      press(350, 1350, 1400);
      assert.equal(view.zoom, 1);
      assert.equal(view.x, 0);

      press(350, 3000, 3050, 390);
      press(350, 3100, 3150, 390);
      assert.equal(view.zoom, 1, "two quick drags");

      press(350, 5000, 5050);
      press(350, 5100, 5900);
      assert.equal(view.zoom, 1, "a finger that is held down");

      press(350, 7000, 7050);
      press(450, 7100, 7150);
      assert.equal(view.zoom, 1, "taps at different places");

      press(350, 9000, 9050);
      touch("Down", 1, 350, 9100);
      touch("Down", 2, 400, 9110);
      touch("Up", 2, 400, 9150);
      touch("Up", 1, 350, 9160);
      assert.equal(view.zoom, 1, "two fingers");
    } finally {
      unmount();
    }
  });

  await it("tells where a double tap was, for apps that decide what it does", () => {
    const taps: unknown[] = [];
    const { view, touch, unmount } = renderContent({
      onDoubleTap: (...place) => {
        taps.push(place);
      },
    });
    try {
      for (const timeMs of [1000, 1100]) {
        touch("Down", 1, 350, timeMs);
        touch("Up", 1, 350, timeMs + 40);
      }
      assert.deepEqual(taps, [[350, 200, { x: 50, y: 0 }]]);
      assert.equal(view.zoom, 1);
    } finally {
      unmount();
    }
  });
});
