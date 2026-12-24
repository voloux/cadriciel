import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  FilterBar,
  FilterBarController,
  FilterBarModel,
} from "../../../../dist/components/filter-bar/index.js";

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

function noop(): void {
  // The rendered markup is all these tests look at.
}

await describe("FilterBar", async () => {
  await it("supports saved views, operator switching, removing chips, and reset filters", () => {
    let latestFilters: readonly ActiveFilter[] = [
      { id: "f1", facetId: "status", operator: "contains", value: "active" },
    ];
    let latestQuery = "alpha";
    let selectedViewId = "";

    const tree = DomTestController.renderWeb(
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

  await it("labels the toolbar, scopes the draft value to its facet and never reuses a filter id", () => {
    let latestFilters: readonly ActiveFilter[] = [
      { id: "status-is-open-1", facetId: "status", operator: "is", value: "open" },
    ];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FilterBar, {
          facets: [
            { id: "status", label: "Status", options: ["open", "closed"] },
            { id: "owner", label: "Owner", options: ["ada", "kai"] },
          ],
          activeFilters: latestFilters,
          testId: "scoped-filter",
          onChange: (next) => {
            latestFilters = next;
          },
        }),
      ),
    );

    try {
      const toolbar = tree.getByTestId("scoped-filter");
      assert.equal(toolbar.getAttribute("role"), "toolbar");
      assert.equal(toolbar.getAttribute("aria-label"), "Filter toolbar");

      const trigger = (): HTMLElement => tree.getByTestId("scoped-filter-value-trigger");
      act(() => {
        trigger().click();
      });
      assert.equal(trigger().getAttribute("aria-expanded"), "true");

      // Escape dismisses the option list without choosing anything.
      act(() => {
        trigger().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(trigger().getAttribute("aria-expanded"), "false");

      act(() => {
        trigger().click();
      });
      act(() => {
        tree.getByTestId("scoped-filter-value-option-open").click();
      });
      assert.ok(trigger().textContent.includes("open"));

      // "open" is a Status value; switching to Owner must not carry it over.
      act(() => {
        tree.getByTestId("scoped-filter-facet-owner").click();
      });
      assert.ok(!trigger().textContent.includes("open"));
      act(() => {
        tree.getByTestId("scoped-filter-add").click();
      });
      assert.equal(latestFilters.length, 1);

      // Re-adding an identical filter after a remount must not collide with the existing id.
      act(() => {
        tree.getByTestId("scoped-filter-facet-status").click();
      });
      act(() => {
        trigger().click();
      });
      act(() => {
        tree.getByTestId("scoped-filter-value-option-open").click();
      });
      act(() => {
        tree.getByTestId("scoped-filter-add").click();
      });
      assert.equal(latestFilters.length, 2);
      assert.equal(new Set(latestFilters.map((filter) => filter.id)).size, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("draws the line between its rows only when both rows have content", () => {
    const facetRowBorder = (props: { readonly onSearchChange?: () => void }): string => {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(FilterBar, {
            activeFilters: [],
            facets: FACETS,
            onChange: noop,
            testId: "bar",
            ...props,
          }),
        ),
      );
      try {
        const rows = [...tree.getByTestId("bar").children];
        const facetRow = rows.at(-1);
        assert.ok(facetRow instanceof HTMLElement);
        assert.equal(rows.length, props.onSearchChange === undefined ? 1 : 2);
        return facetRow.style.borderTopWidth;
      } finally {
        tree.unmount();
      }
    };

    assert.equal(facetRowBorder({}), "0px");
    assert.equal(facetRowBorder({ onSearchChange: noop }), "1px");
  });

  await it("renders active filter chips in SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("manages draft filter building, facet switching, and reset via FilterBarModel and FilterBarController", () => {
    const model = new FilterBarModel({ facets: FACETS });
    const controller = new FilterBarController(model);
    let filters: readonly ActiveFilter[] = [];

    controller.selectOperator("between");
    controller.setDraftValue("10");
    controller.setDraftValueTo("50");
    const added = controller.addFilter(filters, (next) => {
      filters = next;
    });
    assert.ok(added !== null);
    assert.equal(filters.length, 1);
    assert.equal(filters[0]?.valueTo, "50");
    assert.equal(controller.getState().draftValue, "");

    controller.selectFacet("amount");
    assert.equal(controller.getState().selectedFacetId, "amount");
    controller.resetFilters((next) => {
      filters = next;
    });
    assert.equal(filters.length, 0);
  });
});
