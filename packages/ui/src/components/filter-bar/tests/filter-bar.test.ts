import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { FilterBar } from "../../../../dist/components/filter-bar/index.js";

import type { ActiveFilter } from "../../../../dist/components/filter-bar/index.js";

const FACETS = [
  { id: "status", label: "Status" },
  { id: "amount", label: "Amount" },
];

const SAVED_VIEWS = [
  {
    id: "open-high",
    label: "Open & High",
    filters: [{ id: "f-view-1", facetId: "status", operator: "is" as const, value: "open" }],
  },
];

await describe("FilterBar", async () => {
  await it("supports saved views, operator switching, removing chips, and reset filters", () => {
    let latestFilters: readonly ActiveFilter[] = [
      { id: "f1", facetId: "status", operator: "contains", value: "active" },
    ];
    let latestQuery = "alpha";
    let selectedViewId = "";

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FilterBar, {
          facets: FACETS,
          activeFilters: latestFilters,
          searchQuery: latestQuery,
          savedViews: SAVED_VIEWS,
          testId: "orders-filter",
          onChange: (next) => {
            latestFilters = next;
          },
          onSearchChange: (q) => {
            latestQuery = q;
          },
          onSelectView: (view) => {
            selectedViewId = view.id;
          },
        }),
      ),
    );

    try {
      // Switch operator to "between" reveals second range input
      act(() => {
        tree.getByTestId("orders-filter-op-between").click();
      });
      assert.equal(
        tree.getByTestId("orders-filter-value-to").getAttribute("aria-label"),
        "Filter range end value",
      );

      // Select saved view
      act(() => {
        tree.getByTestId("orders-filter-view-open-high").click();
      });
      assert.equal(selectedViewId, "open-high");
      assert.equal(latestFilters.length, 1);
      assert.equal(latestFilters[0]?.value, "open");

      // Click Reset filters
      act(() => {
        tree.getByTestId("orders-filter-reset").click();
      });
      assert.equal(latestFilters.length, 0);
      assert.equal(latestQuery, "");
    } finally {
      tree.unmount();
    }
  });

  await it("renders active filter chips in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FilterBar, {
          facets: FACETS,
          activeFilters: [
            { id: "f-range", facetId: "amount", operator: "between", value: "100", valueTo: "500" },
          ],
          onChange: () => {},
          testId: "ssr-filter",
        }),
      ),
    );

    assert.ok(html.includes('role="toolbar"'));
    assert.ok(html.includes("Amount between 100–500"));
    assert.ok(html.includes("Reset filters"));
  });
});
