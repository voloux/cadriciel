import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { MapSurface } from "../../../../dist/components/map-surface/index.js";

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

await describe("MapSurface", async () => {
  await it("renders markers, clusters, glass zoom/recenter controls, and linked detail card", () => {
    const selectedHistory: Array<string | null> = [];

    const view = renderWeb(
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

      // Zoom in and recenter
      act(() => {
        view.getByTestId("city-map-zoom-in").click();
      });
      assert.equal(view.getByTestId("city-map-zoom-level").textContent, "z13");

      act(() => {
        view.getByTestId("city-map-recenter").click();
      });
      assert.equal(view.getByTestId("city-map-zoom-level").textContent, "z12");

      // Select marker -> opens linked detail card
      act(() => {
        view.getByTestId("city-map-marker-hq").click();
      });
      const detailCard = view.getByTestId("city-map-detail-card");
      assert.ok(detailCard.textContent.includes("Voloux HQ"));
      assert.ok(detailCard.textContent.includes("San Francisco Studio"));
      assert.deepEqual(selectedHistory, ["hq"]);

      // Close detail card
      act(() => {
        view.getByTestId("city-map-detail-close").click();
      });
      assert.deepEqual(selectedHistory, ["hq", null]);
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR synced to color scheme", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" }, scheme: "light" },
        createElement(MapSurface, { center: { lat: 40.7128, lng: -74.006 }, markers: MAP_MARKERS }),
      ),
    );
    assert.ok(html.includes("Interactive map (light theme)"));
    assert.ok(html.includes("<svg"));
  });
});
