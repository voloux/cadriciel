import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  DataTable,
  DataTableController,
  DataTableModel,
} from "../../../../dist/components/data-table/index.js";

interface EmployeeRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly name: string;
  readonly team: string;
  readonly score: number;
}

interface ScoreRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly name: string;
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

    const tree = DomTestController.renderWeb(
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

  await it("keeps sorting usable after manual reordering and aligns pinned utility headers", () => {
    const rowOrders: Array<readonly string[]> = [];
    const columnOrders: Array<readonly string[]> = [];
    const rows: readonly ScoreRow[] = [
      { id: "r1", name: "Cara", score: 3 },
      { id: "r2", name: "Abe", score: 1 },
      { id: "r3", name: "Bo", score: 2 },
    ];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DataTable<ScoreRow>, {
          columns: [
            { id: "name", header: "Name", pinned: "left" as const },
            { id: "score", header: "Score" },
          ],
          rows,
          getRowId: (row) => row.id,
          selectable: true,
          reorderableRows: true,
          reorderableColumns: true,
          onRowOrderChange: (ids: readonly string[]) => {
            rowOrders.push(ids);
          },
          onColumnOrderChange: (ids: readonly string[]) => {
            columnOrders.push(ids);
          },
          testId: "ord",
        }),
      ),
    );

    const renderedRowIds = (): string[] =>
      tree
        .queryAll('[data-testid^="ord-row-r"]')
        .map((node) => node.getAttribute("data-testid") ?? "")
        .filter((id) => !id.includes("grip"));

    try {
      // The select-all header cell sticks after the 28px grip column, like the body cells.
      const selectAllCell = tree.getByTestId("ord-select-all").parentElement;
      const bodySelectCell = tree.getByTestId("ord-select-r1").parentElement;
      assert.ok(selectAllCell !== null && bodySelectCell !== null);
      assert.ok((selectAllCell.getAttribute("style") ?? "").includes("inset-inline-start: 28px"));
      assert.ok((bodySelectCell.getAttribute("style") ?? "").includes("inset-inline-start: 28px"));

      // Alt+ArrowDown on the grip moves the row, announces it and keeps focus on the grip.
      const grip = tree.getByTestId("ord-row-grip-r1");
      act(() => {
        grip.focus();
        grip.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, bubbles: true }),
        );
      });
      assert.deepEqual(rowOrders, [["r2", "r1", "r3"]]);
      assert.deepEqual(renderedRowIds(), ["ord-row-r2", "ord-row-r1", "ord-row-r3"]);
      assert.ok(
        tree.getByTestId("ord-live").textContent.includes("Moved row r1 to position 2 of 3"),
      );
      assert.equal(tree.container.ownerDocument.activeElement, tree.getByTestId("ord-row-grip-r1"));

      // Sorting must win over the earlier manual order.
      act(() => {
        tree.getByTestId("ord-sort-score").click();
      });
      assert.equal(tree.getByTestId("ord-header-score").getAttribute("aria-sort"), "ascending");
      assert.deepEqual(renderedRowIds(), ["ord-row-r2", "ord-row-r3", "ord-row-r1"]);

      // ...and a later manual move clears the sort the headers report.
      act(() => {
        tree
          .getByTestId("ord-row-grip-r1")
          .dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true, bubbles: true }),
          );
      });
      assert.equal(tree.getByTestId("ord-header-score").getAttribute("aria-sort"), "none");
      assert.deepEqual(renderedRowIds(), ["ord-row-r2", "ord-row-r1", "ord-row-r3"]);

      // Column drag: a move with no button held is not a drag; a real one reorders.
      const nameHeader = tree.getByTestId("ord-header-name");
      const scoreHeader = tree.getByTestId("ord-header-score");
      Reflect.set(nameHeader, "getBoundingClientRect", () => ({
        left: 0,
        right: 160,
        top: 0,
        bottom: 40,
      }));
      Reflect.set(scoreHeader, "getBoundingClientRect", () => ({
        left: 160,
        right: 320,
        top: 0,
        bottom: 40,
      }));
      act(() => {
        nameHeader.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 20, clientY: 10, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        nameHeader.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 200, clientY: 10, buttons: 0, bubbles: true }),
        );
      });
      act(() => {
        nameHeader.dispatchEvent(
          new MouseEvent("pointerup", { clientX: 200, clientY: 10, bubbles: true }),
        );
      });
      assert.deepEqual(columnOrders, []);

      act(() => {
        nameHeader.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 20, clientY: 10, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        nameHeader.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 200, clientY: 10, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        nameHeader.dispatchEvent(
          new MouseEvent("pointerup", { clientX: 200, clientY: 10, bubbles: true }),
        );
      });
      assert.deepEqual(columnOrders, [["score", "name"]]);
      assert.ok(
        tree.getByTestId("ord-live").textContent.includes('Moved column "Name" to position 2 of 2'),
      );
    } finally {
      tree.unmount();
    }
  });

  await it("renders virtualized grid in SSR", () => {
    const html = DomTestController.renderSsr(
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

    const tree = DomTestController.renderWeb(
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

  await it("manages filtering, sorting, selection, resizing, and CSV export via DataTableModel and DataTableController", () => {
    const model = new DataTableModel<EmployeeRow>({
      columns: COLUMNS,
      rows: ROWS,
      getRowId: (row) => row.id,
      paginated: true,
      pageSize: 2,
      selectable: true,
    });
    const controller = new DataTableController<EmployeeRow>(model);

    assert.equal(controller.getState().visibleRows.length, 3);
    assert.equal(controller.getState().displayedRows.length, 2);
    assert.equal(controller.getState().totalPages, 2);

    controller.handleToggleSort("name", false);
    assert.equal(controller.getState().visibleRows[0]?.name, "Ada");
    assert.equal(controller.getState().sortDescriptors[0]?.direction, "asc");

    controller.handleFilterChange("Core");
    assert.equal(controller.getState().visibleRows.length, 2);
    assert.equal(controller.getState().totalPages, 1);

    controller.handleToggleSelectAll();
    assert.equal(controller.getState().allVisibleSelected, true);
    assert.equal(controller.getState().selectAllChecked, true);

    controller.handleColumnResize("name", 220);
    assert.equal(controller.getColumnWidth("name"), 220);

    const csv = controller.handleExportCsv();
    assert.ok(csv.includes("Name,Team,Score"));
    assert.ok(csv.includes("Ada,Core,95"));
  });

  await it("supports spreadsheet gridNavigation, TreeGrid subRows, separator resize handles, and F2 inline edit commit", () => {
    const commits: Array<{ rowId: string; columnId: string; value: string }> = [];
    interface GridRow extends Readonly<Record<string, unknown>> {
      readonly id: string;
      readonly name: string;
      readonly role: string;
      readonly subRows?: readonly GridRow[] | undefined;
    }

    const rows: readonly GridRow[] = [
      {
        id: "1",
        name: "Ada",
        role: "Engineer",
        subRows: [{ id: "1a", name: "Ada Jr", role: "Intern" }],
      },
      { id: "2", name: "Grace", role: "Architect" },
    ];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DataTable<GridRow>, {
          testId: "grid",
          rows,
          getRowId: (r) => r.id,
          getSubRows: (r) => r.subRows,
          gridNavigation: true,
          columns: [
            { id: "name", header: "Name", widthPx: 160, editable: true },
            { id: "role", header: "Role", widthPx: 160, editable: true },
          ],
          onCellCommit: (rowId, columnId, value) => {
            commits.push({ rowId, columnId, value });
          },
        }),
      ),
    );

    try {
      assert.ok(tree.query('[role="treegrid"]') !== null);
      assert.ok(tree.queryAll('[role="separator"]').length > 0);

      const firstCell = tree.queryAll('[role="gridcell"]')[0];
      assert.ok(firstCell !== undefined);
      act(() => {
        firstCell.focus();
      });
      DomTestController.dispatchKey(firstCell, "F2");
      const editInput = tree.container.querySelector("input");
      assert.ok(editInput !== null);
      DomTestController.dispatchKey(editInput, "Enter");
      assert.equal(commits.length, 1);
      const [firstCommit] = commits;
      assert.ok(firstCommit !== undefined);
      assert.equal(firstCommit.rowId, "1");
      assert.equal(firstCommit.columnId, "name");
    } finally {
      tree.unmount();
    }
  });
});
