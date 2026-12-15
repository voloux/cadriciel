import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { DataTable } from "../../../../dist/components/data-table/index.js";

interface EmployeeRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly name: string;
  readonly team: string;
  readonly score: number;
}

const COLUMNS = [
  { id: "name", header: "Name", pinned: "left" as const, widthPx: 140 },
  { id: "team", header: "Team", widthPx: 120 },
  { id: "score", header: "Score", widthPx: 100 },
];

const ROWS: readonly EmployeeRow[] = [
  { id: "e1", name: "Zoe", team: "Core", score: 80 },
  { id: "e2", name: "Ada", team: "Core", score: 95 },
  { id: "e3", name: "Kai", team: "Design", score: 88 },
];

await describe("DataTable", async () => {
  await it("supports sorting, selection, row expansion, and CSV export", () => {
    const selections: Array<readonly string[]> = [];
    let exportedCsv = "";

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DataTable<EmployeeRow>, {
          columns: COLUMNS,
          rows: ROWS,
          getRowId: (row) => row.id,
          selectable: true,
          filterable: true,
          ariaLabel: "Team directory",
          testId: "emp-table",
          onSelectionChange: (ids) => {
            selections.push(ids);
          },
          renderExpandedRow: (row) => createElement("span", null, `Details for ${row.name}`),
          onExportCsv: (csv) => {
            exportedCsv = csv;
          },
        }),
      ),
    );

    try {
      const grid = tree.getByTestId("emp-table-grid");
      assert.equal(grid.getAttribute("role"), "grid");

      // Sort by name ascending
      const sortNameBtn = tree.getByTestId("emp-table-sort-name");
      act(() => {
        sortNameBtn.click();
      });

      // Multi-sort by score with Shift+Click
      const sortScoreBtn = tree.getByTestId("emp-table-sort-score");
      act(() => {
        sortScoreBtn.dispatchEvent(new MouseEvent("click", { shiftKey: true, bubbles: true }));
      });

      // Select row e2
      const selectE2 = tree.getByTestId("emp-table-select-e2");
      act(() => {
        selectE2.click();
      });
      assert.deepEqual(selections, [["e2"]]);

      // Expand row e2
      const expandE2 = tree.getByTestId("emp-table-expand-e2");
      act(() => {
        expandE2.click();
      });
      assert.ok(tree.getByTestId("emp-table-expanded-e2").textContent.includes("Details for Ada"));

      // Export CSV
      const exportBtn = tree.getByTestId("emp-table-export-csv");
      act(() => {
        exportBtn.click();
      });
      assert.ok(exportedCsv.includes("Name,Team,Score"));
      assert.ok(exportedCsv.includes("Ada,Core,95"));
    } finally {
      tree.unmount();
    }
  });

  await it("renders virtualized grid in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DataTable<EmployeeRow>, {
          columns: COLUMNS,
          rows: ROWS,
          getRowId: (row) => row.id,
          testId: "ssr-table",
        }),
      ),
    );

    assert.ok(html.includes('role="grid"'));
    assert.ok(html.includes('role="columnheader"'));
    assert.ok(html.includes("Ada"));
  });

  await it("supports paginated slicing, row-range summary, and filter match count badge", () => {
    const manyRows: readonly EmployeeRow[] = [
      { id: "r1", name: "Alice", team: "Core", score: 91 },
      { id: "r2", name: "Bob", team: "Core", score: 84 },
      { id: "r3", name: "Cara", team: "Design", score: 92 },
      { id: "r4", name: "Dan", team: "Infra", score: 78 },
      { id: "r5", name: "Eve", team: "Core", score: 99 },
    ];
    const pageChanges: number[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DataTable<EmployeeRow>, {
          columns: COLUMNS,
          rows: manyRows,
          getRowId: (row) => row.id,
          filterable: true,
          filterValue: "Core",
          paginated: true,
          pageSize: 2,
          defaultPage: 1,
          testId: "paged-table",
          onPageChange: (nextPage) => {
            pageChanges.push(nextPage);
          },
        }),
      ),
    );

    try {
      const matchBadge = tree.getByTestId("paged-table-match-count");
      assert.equal(matchBadge.textContent, "3 of 5 rows");

      const rangeSummary = tree.getByTestId("paged-table-range-summary");
      assert.equal(rangeSummary.textContent, "Showing 1–2 of 3");

      // Only page 1 rows (r1, r2) should be rendered, not r5
      assert.ok(tree.container.querySelector('[data-testid="paged-table-row-r1"]') !== null);
      assert.ok(tree.container.querySelector('[data-testid="paged-table-row-r2"]') !== null);
      assert.equal(tree.container.querySelector('[data-testid="paged-table-row-r5"]'), null);

      const nextBtn = tree.getByTestId("paged-table-pagination-next");
      act(() => {
        nextBtn.click();
      });

      assert.deepEqual(pageChanges, [2]);
      assert.equal(rangeSummary.textContent, "Showing 3–3 of 3");
      assert.ok(tree.container.querySelector('[data-testid="paged-table-row-r5"]') !== null);
      assert.equal(tree.container.querySelector('[data-testid="paged-table-row-r1"]'), null);
    } finally {
      tree.unmount();
    }
  });
});
