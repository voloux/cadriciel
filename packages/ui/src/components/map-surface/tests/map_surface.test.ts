import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  MapSurface,
  MapSurfaceController,
  MapSurfaceModel,
  MapSurfaceStyleResolver,
} from "../../../../dist/components/map-surface/index.js";

import type { ReactElement } from "react";

const MAP_MARKERS = [
  {
    id: "hq",
    label: "Voloux HQ",
    lat: 37.7749,
    lng: -122.4194,
    description: "San Francisco Studio",
  },
  { id: "hub", label: "Bay Cluster", lat: 37.789, lng: -122.401, clusterCount: 12 },
];

const SAN_FRANCISCO = { lat: 37.7749, lng: -122.4194 };

function renderWheelMap(pinchZoom: boolean): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated", interaction: { gestures: { pinchZoom } } } },
    createElement(MapSurface, { center: SAN_FRANCISCO, zoom: 12, testId: "wheel-map" }),
  );
}

function renderSyncMap(lat: number, lng: number): ReactElement {
  return createElement(
    VolouxProvider,
    {
      config: {
        preset: "elevated",
        interaction: { focusRing: { width: 3, offset: 0, style: "solid", visibility: "always" } },
      },
    },
    createElement(MapSurface, {
      center: { lat, lng },
      zoom: 12,
      markers: MAP_MARKERS,
      testId: "sync-map",
    }),
  );
}

function wheel(target: Element, deltaY: number): void {
  const event = new Event("wheel", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "deltaY", { value: deltaY });
  act(() => {
    target.dispatchEvent(event);
  });
}

await describe("MapSurface", async () => {
  await it("renders markers, clusters, glass zoom/recenter controls, and linked detail card", () => {
    const selectedHistory: Array<string | null> = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "dark" },
        createElement(MapSurface, {
          center: { lat: 37.7749, lng: -122.4194 },
          zoom: 12,
          markers: MAP_MARKERS,
          onSelectMarker: (id: string | null) => {
            selectedHistory.push(id);
          },
          testId: "city-map",
        }),
      ),
    );

    try {
      const root = view.getByTestId("city-map");
      assert.equal(root.getAttribute("aria-label"), "Interactive map (dark theme)");
      assert.equal(view.getByTestId("city-map-zoom-level").textContent, "z12");
      assert.equal(view.getByTestId("city-map-marker-hub").textContent, "12");

      act(() => {
        view.getByTestId("city-map-zoom-in").click();
      });
      assert.equal(view.getByTestId("city-map-zoom-level").textContent, "z13");

      act(() => {
        view.getByTestId("city-map-recenter").click();
      });
      assert.equal(view.getByTestId("city-map-zoom-level").textContent, "z12");

      act(() => {
        view.getByTestId("city-map-marker-hq").click();
      });
      const detailCard = view.getByTestId("city-map-detail-card");
      assert.ok(detailCard.textContent.includes("Voloux HQ"));
      assert.ok(detailCard.textContent.includes("San Francisco Studio"));
      assert.deepEqual(selectedHistory, ["hq"]);

      act(() => {
        view.getByTestId("city-map-detail-close").click();
      });
      assert.deepEqual(selectedHistory, ["hq", null]);
    } finally {
      view.unmount();
    }
  });

  await it("zooms one level per wheel notch, honours the gesture config, and leaves browser zoom chords alone", () => {
    const view = DomTestController.renderWeb(renderWheelMap(true));
    try {
      const viewport = view.getByTestId("wheel-map-viewport");
      const level = view.getByTestId("wheel-map-zoom-level");
      assert.equal(viewport.getAttribute("role"), "application");
      assert.ok((viewport.getAttribute("aria-label") ?? "").includes("Arrow keys pan"));

      for (let i = 0; i < 30; i += 1) {
        wheel(viewport, -4);
      }
      assert.equal(level.textContent, "z13");

      act(() => {
        viewport.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "+",
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
      assert.equal(level.textContent, "z13");
      act(() => {
        viewport.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
      });
      assert.equal(level.textContent, "z14");

      for (let i = 0; i < 4; i += 1) {
        act(() => {
          view.getByTestId("wheel-map-zoom-in").click();
        });
      }
      assert.equal(level.textContent, "z18");
      assert.equal(view.getByTestId("wheel-map-zoom-in").getAttribute("aria-disabled"), "true");
      assert.equal(view.getByTestId("wheel-map-zoom-in").hasAttribute("disabled"), false);
    } finally {
      view.unmount();
    }

    const gated = DomTestController.renderWeb(renderWheelMap(false));
    try {
      const viewport = gated.getByTestId("wheel-map-viewport");
      wheel(viewport, -240);
      assert.equal(gated.getByTestId("wheel-map-zoom-level").textContent, "z12");
    } finally {
      gated.unmount();
    }
  });

  await it("follows a new center prop, projects latitude on the same scale as panning, and rings the focused viewport", () => {
    const view = DomTestController.renderWeb(renderSyncMap(37.7749, -122.4194));
    try {
      const hq = view.getByTestId("sync-map-marker-hq");
      const hub = view.getByTestId("sync-map-marker-hub");
      assert.equal(hq.style.left, "50%");
      assert.equal(hq.style.top, "50%");
      const expectedTop =
        Math.round((50 + ((37.7749 - 37.789) / (180 / 2 ** 12)) * 100) * 100) / 100;
      assert.equal(hub.style.top, `${String(expectedTop)}%`);

      view.rerender(renderSyncMap(37.789, -122.401));
      assert.equal(hub.style.left, "50%");
      assert.equal(hub.style.top, "50%");

      const viewport = view.getByTestId("sync-map-viewport");
      act(() => {
        viewport.focus();
      });
      assert.ok(view.getByTestId("sync-map-focus-ring").style.boxShadow.includes("3px"));
      act(() => {
        hub.focus();
      });
      assert.equal(view.container.querySelector('[data-testid="sync-map-focus-ring"]'), null);
    } finally {
      view.unmount();
    }
  });

  await it("pans by the dragged distance when the parent feeds onCenterChange back into center", () => {
    const centers: Array<{ readonly lat: number; readonly lng: number }> = [];
    const renderMap = (center: { readonly lat: number; readonly lng: number }): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MapSurface, {
          center,
          zoom: 12,
          onCenterChange: (next: { readonly lat: number; readonly lng: number }) => {
            centers.push(next);
          },
          testId: "fed-map",
        }),
      );

    const view = DomTestController.renderWeb(renderMap(SAN_FRANCISCO));

    try {
      const dragLayer = view.getByTestId("fed-map-canvas").parentElement;
      assert.ok(dragLayer !== null);
      const pointer = (type: string, clientX: number): void => {
        act(() => {
          dragLayer.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX, clientY: 100 }));
        });
        view.rerender(renderMap(centers.at(-1) ?? SAN_FRANCISCO));
      };

      pointer("pointerdown", 100);
      pointer("pointermove", 150);
      pointer("pointermove", 200);
      pointer("pointercancel", 200);

      const expectedLng = SAN_FRANCISCO.lng - (100 / 420) * (360 / 2 ** 12);
      const last = centers.at(-1);
      assert.ok(last !== undefined);
      assert.ok(
        Math.abs(last.lng - expectedLng) < 1e-9,
        `${String(last.lng)} vs ${String(expectedLng)}`,
      );
    } finally {
      view.unmount();
    }
  });

  await it("recenters to the starting zoom and scales the backdrop when zoom is fully controlled", () => {
    let zoom = 12;
    const renderMap = (): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MapSurface, {
          center: SAN_FRANCISCO,
          zoom,
          onZoomChange: (next: number) => {
            zoom = next;
          },
          testId: "ctl-map",
        }),
      );

    const view = DomTestController.renderWeb(renderMap());

    try {
      const backdrop = view.getByTestId("ctl-map-canvas").parentElement;
      assert.ok(backdrop !== null);
      assert.ok(backdrop.style.transform.includes("scale(1.000)"));

      act(() => {
        view.getByTestId("ctl-map-zoom-in").click();
      });
      view.rerender(renderMap());
      assert.equal(view.getByTestId("ctl-map-zoom-level").textContent, "z13");
      assert.ok(backdrop.style.transform.includes("scale(1.189)"));

      act(() => {
        view.getByTestId("ctl-map-recenter").click();
      });
      view.rerender(renderMap());
      assert.equal(view.getByTestId("ctl-map-zoom-level").textContent, "z12");
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR synced to color scheme", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" }, scheme: "light" },
        createElement(MapSurface, { center: { lat: 40.7128, lng: -74.006 }, markers: MAP_MARKERS }),
      ),
    );
    assert.ok(html.includes("Interactive map (light theme)"));
    assert.ok(html.includes("<svg"));
  });

  await it("manages zoom, center, and marker selection via MapSurfaceModel and MapSurfaceController", () => {
    const model = new MapSurfaceModel({
      center: SAN_FRANCISCO,
      zoom: 12,
      hasOnZoomChange: false,
      minZoom: 2,
      maxZoom: 18,
      height: 280,
      reducedMotion: false,
      wheelZoomEnabled: true,
    });
    const controller = new MapSurfaceController(model);
    controller.updateZoom(14);
    assert.equal(controller.getState().activeZoom, 14);
    controller.handleRecenter({});
    assert.equal(controller.getState().activeZoom, 12);
    assert.equal(typeof MapSurfaceStyleResolver.resolve, "function");
  });

  await it("points a pin at its location and centers a cluster on it", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MapSurface, {
          center: { lat: 40.7128, lng: -74.006 },
          markers: MAP_MARKERS,
          testId: "pins",
        }),
      ),
    );
    try {
      const pin = view.getByTestId("pins-marker-hq").style;
      // A square with three round corners, turned so that the fourth one points down.
      assert.ok(pin.transform.includes("rotate(-45deg)"), pin.transform);
      assert.ok(pin.transform.includes("translateY(-17px)"), pin.transform);
      assert.equal(
        view.getByTestId("pins-marker-hub").style.transform,
        "translate(-50%, -50%) scale(1)",
      );
    } finally {
      view.unmount();
    }
  });
});
