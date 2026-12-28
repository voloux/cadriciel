import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  DataTable,
  DataTableController,
  DataTableModel,
} from "../../../../dist/components/data-table/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";

import type { DataTableProps } from "../../../../dist/components/data-table/index.js";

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

interface StockRow extends Readonly<Record<string, unknown>> {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
  readonly parts?: readonly StockRow[] | undefined;
}

type StockTree = ReturnType<typeof DomTestController.renderWeb>;

const STOCK_COLUMNS = [
  { id: "name", header: "Name" },
  { id: "amount", header: "Amount", align: "end" as const },
  { id: "site", header: "Site" },
];

function createStock(count: number): readonly StockRow[] {
  return Array.from({ length: count }, (_row, index) => ({
    id: `r${String(index)}`,
    name: `Item ${String(index)}`,
    amount: index % 2,
    site: `Site ${String(index)}`,
  }));
}

const STOCK = createStock(4);
const NESTED_STOCK: readonly StockRow[] = [
  {
    id: "desk",
    name: "Desk",
    amount: 1,
    parts: [
      { id: "top", name: "Top", amount: 1 },
      { id: "leg", name: "Leg", amount: 4 },
    ],
  },
  { id: "chair", name: "Chair", amount: 2 },
];

function readId(row: StockRow): string {
  return row.id;
}

function readParts(row: StockRow): readonly StockRow[] | undefined {
  return row.parts;
}

function stockTable(
  props: Partial<DataTableProps<StockRow>>,
  config: PartialVolouxConfig = { preset: "elevated" },
): ReactElement {
  return createElement(
    VolouxProvider,
    { config },
    createElement(DataTable<StockRow>, {
      testId: "st",
      rows: STOCK,
      columns: STOCK_COLUMNS,
      getRowId: readId,
      ...props,
    }),
  );
}

function useControlledSelection(): ReactElement {
  const [selectedRowIds, setSelectedRowIds] = useState<readonly string[]>([]);
  return stockTable({ selectable: true, selectedRowIds, onSelectionChange: setSelectedRowIds });
}

function useRemovableRows(): ReactElement {
  const [rows, setRows] = useState(STOCK);
  return stockTable({
    rows,
    columns: [
      {
        id: "remove",
        header: "Remove",
        renderCell: ({ id }) =>
          createElement("button", {
            "data-testid": `remove-${id}`,
            onClick: () => {
              setRows((prev) => prev.filter((row) => row.id !== id));
            },
          }),
      },
    ],
  });
}

/** The table, cell, row, or control that has the focus, without the prefix of the table. */
function focusedId(tree: StockTree): string {
  const id = tree.container.ownerDocument.activeElement?.getAttribute("data-testid") ?? "";
  return id.replace(/^st-/u, "");
}

/** Presses keys on whatever has the focus and returns what has it afterwards. */
function press(
  tree: StockTree,
  key: string,
  modifiers: { readonly shiftKey?: boolean; readonly metaKey?: boolean } = {},
): string {
  const target = tree.container.ownerDocument.activeElement;
  assert.ok(target !== null);
  DomTestController.dispatchKey(target, key, modifiers);
  return focusedId(tree);
}

function focus(tree: StockTree, testId: string): void {
  act(() => {
    tree.getByTestId(testId).focus();
  });
}

function click(tree: StockTree, testId: string): void {
  act(() => {
    tree.getByTestId(testId).click();
  });
}

function shownRowIds(tree: StockTree): readonly string[] {
  return tree
    .queryAll('[role="row"][data-testid]')
    .map((row) => (row.getAttribute("data-testid") ?? "").replace("st-row-", ""));
}

function pickedRowIds(tree: StockTree): readonly string[] {
  return tree
    .queryAll('[role="row"][aria-selected="true"]')
    .map((row) => (row.getAttribute("data-testid") ?? "").replace("st-row-", ""));
}

function tabStops(tree: StockTree, role: "gridcell" | "row"): readonly string[] {
  return tree
    .queryAll(`[role="${role}"][tabindex="0"]`)
    .map((node) => (node.getAttribute("data-testid") ?? "").replace("st-", ""));
}

function columnSlots(
  columnWindow: { readonly startIndex: number; readonly endIndex: number } | null,
  keptColumnIds: readonly string[],
): readonly string[] {
  return DataTableController.resolveColumnSlots<StockRow>({
    columns: ["a", "b", "c", "d", "e"].map((id) => ({
      id,
      header: id,
      ...(id === "a" ? { pinned: "left" as const } : {}),
    })),
    columnWidths: [10, 20, 30, 40, 50],
    columnWindow,
    keptColumnIds,
    controlColumnCount: 1,
  }).map((slot) =>
    slot.kind === "space" ? String(slot.width) : `${slot.key}${String(slot.ariaColIndex ?? "")}`,
  );
}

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

await describe("DataTable selection, sorting, and layout", async () => {
  await it("adds each selected row to a controlled selection", () => {
    const tree = DomTestController.renderWeb(createElement(useControlledSelection));
    try {
      for (const id of ["r2", "r0", "r3"]) {
        click(tree, `st-select-${id}`);
      }
      assert.deepEqual(pickedRowIds(tree), ["r0", "r2", "r3"]);
      click(tree, "st-select-r2");
      assert.deepEqual(pickedRowIds(tree), ["r0", "r3"]);
    } finally {
      tree.unmount();
    }
  });

  await it("sorts by another column as well when Shift is held", () => {
    const tree = DomTestController.renderWeb(stockTable({}));
    try {
      click(tree, "st-sort-amount");
      act(() => {
        const button = tree.getByTestId("st-sort-name");
        button.dispatchEvent(new MouseEvent("pointerdown", { shiftKey: true, bubbles: true }));
        button.click();
      });
      assert.equal(tree.getByTestId("st-header-amount").getAttribute("aria-sort"), "ascending");
      assert.equal(tree.getByTestId("st-header-name").getAttribute("aria-sort"), "ascending");
      assert.deepEqual(shownRowIds(tree), ["r0", "r2", "r1", "r3"]);
    } finally {
      tree.unmount();
    }
  });

  await it("aligns cells with their header and takes the row height from the theme", () => {
    const tree = DomTestController.renderWeb(
      stockTable({}, { preset: "elevated", geometryScale: { density: "compact" } }),
    );
    try {
      const cell = tree.getByTestId("st-cell-r0-amount");
      const label = tree.getByTestId("st-sort-amount");
      assert.ok(cell.firstElementChild instanceof HTMLElement);
      assert.equal(cell.firstElementChild.style.justifyContent, "flex-end");
      assert.equal(tree.getByTestId("st-header-amount").style.justifyContent, "flex-end");
      assert.equal(label.style.flexDirection, "row-reverse", "the arrow is on the inner side");

      // 20px of text and twice 10px of compact padding, of which the divider takes one.
      const content = tree.getByTestId("st-row-r0").firstElementChild;
      assert.ok(content instanceof HTMLElement);
      assert.equal(content.style.minHeight, "39px");
      assert.equal(content.style.height, "", "short tables grow with their content");
    } finally {
      tree.unmount();
    }
  });

  await it("counts rows and columns that are not rendered for assistive technology", () => {
    const columns = Array.from({ length: 30 }, (_column, index) => ({
      id: `c${String(index)}`,
      header: `Column ${String(index)}`,
    }));
    const tree = DomTestController.renderWeb(
      stockTable({ rows: createStock(200), columns, selectable: true }),
    );
    try {
      const grid = tree.getByTestId("st-grid");
      assert.equal(grid.getAttribute("aria-rowcount"), "201");
      assert.equal(grid.getAttribute("aria-colcount"), "31");
      assert.equal(tree.getByTestId("st-row-r0").getAttribute("aria-rowindex"), "2");
      assert.equal(tree.getByTestId("st-header-c0").getAttribute("aria-colindex"), "2");
      assert.ok(shownRowIds(tree).length < 30);
      assert.equal(tree.query('[data-testid="st-header-c29"]'), null);

      tree.rerender(stockTable({}));
      assert.equal(tree.getByTestId("st-grid").hasAttribute("aria-rowcount"), false);
      assert.equal(tree.getByTestId("st-row-r0").hasAttribute("aria-rowindex"), false);
    } finally {
      tree.unmount();
    }
  });

  await it("names the resize handles and shows the new width below the header", () => {
    const tree = DomTestController.renderWeb(stockTable({}));
    try {
      const handle = tree.getByTestId("st-resize-name");
      assert.equal(handle.getAttribute("aria-label"), "Resize Name column");
      assert.equal(handle.getAttribute("aria-valuenow"), "160");
      DomTestController.dispatchKey(handle, "ArrowRight");
      assert.equal(handle.getAttribute("aria-valuenow"), "176");
      assert.equal(handle.getAttribute("aria-valuetext"), "176px");

      act(() => {
        handle.dispatchEvent(new MouseEvent("pointerdown", { buttons: 1, bubbles: true }));
      });
      const size = tree.getByTestId("st-resize-hud-name");
      assert.equal(size.textContent, "176px");
      assert.equal(size.style.top, "100%");
    } finally {
      tree.unmount();
    }
  });

  await it("starts another page at its first row", () => {
    const tree = DomTestController.renderWeb(
      stockTable({ gridNavigation: true, paginated: true, pageSize: 2 }),
    );
    try {
      const scrolls: unknown[] = [];
      const scrollArea = tree.getByTestId("st-grid").firstElementChild;
      assert.ok(scrollArea !== null);
      Object.defineProperty(scrollArea, "scrollTo", {
        value: (options: unknown) => {
          scrolls.push(options);
        },
      });
      focus(tree, "st-cell-r1-name");
      click(tree, "st-pagination-next");
      assert.deepEqual(scrolls, [{ top: 0, y: 0, animated: false }]);
      assert.deepEqual(tabStops(tree, "gridcell"), ["cell-r2-name"]);
    } finally {
      tree.unmount();
    }
  });

  await it("focuses the next row's control when a row is removed", () => {
    const tree = DomTestController.renderWeb(createElement(useRemovableRows));
    try {
      InputModalityController.resetForTests("keyboard");
      focus(tree, "remove-r1");
      click(tree, "remove-r1");
      assert.equal(focusedId(tree), "remove-r2");
    } finally {
      tree.unmount();
    }
  });
});

await describe("DataTable grid navigation", async () => {
  await it("reaches every row and column of a long table from one Tab stop", () => {
    const tree = DomTestController.renderWeb(
      stockTable({ rows: createStock(200), gridNavigation: true }),
    );
    try {
      assert.deepEqual(tabStops(tree, "gridcell"), ["cell-r0-name"]);
      focus(tree, "st-cell-r0-name");
      assert.equal(press(tree, "End", { metaKey: true }), "cell-r199-site");
      assert.equal(press(tree, "Home"), "cell-r199-name");
      assert.equal(press(tree, "ArrowUp"), "cell-r198-name");
      assert.equal(press(tree, "ArrowRight"), "cell-r198-amount");
      assert.deepEqual(tabStops(tree, "gridcell"), ["cell-r198-amount"]);
      assert.equal(press(tree, "Home", { metaKey: true }), "cell-r0-name");
      // 360px show the header and seven rows. One of them stays in view.
      assert.equal(press(tree, "PageDown"), "cell-r6-name");
      assert.equal(press(tree, "PageUp"), "cell-r0-name");
    } finally {
      tree.unmount();
    }
  });

  await it("marks the active cell and the selected range in pinned columns as well", () => {
    const tree = DomTestController.renderWeb(
      stockTable({
        gridNavigation: true,
        columns: STOCK_COLUMNS.map((column) =>
          column.id === "name" ? { ...column, pinned: "left" as const } : column,
        ),
      }),
    );
    const cell = (id: string): HTMLElement => tree.getByTestId(`st-cell-${id}`);
    try {
      focus(tree, "st-cell-r1-name");
      assert.ok(cell("r1-name").style.boxShadow.includes("inset"));

      press(tree, "ArrowDown", { shiftKey: true });
      assert.equal(press(tree, "ArrowRight", { shiftKey: true }), "cell-r2-amount");
      const marked = tree
        .queryAll('[data-grid-selected="true"]')
        .map((node) => node.getAttribute("data-testid"));
      assert.deepEqual(marked, [
        "st-cell-r1-name",
        "st-cell-r1-amount",
        "st-cell-r2-name",
        "st-cell-r2-amount",
      ]);
      const fill = cell("r1-amount").style.backgroundColor;
      assert.notEqual(fill, "");
      assert.equal(cell("r1-name").style.backgroundColor, fill);
      assert.notEqual(cell("r0-name").style.backgroundColor, fill);

      assert.equal(press(tree, "ArrowLeft"), "cell-r2-name");
      assert.equal(tree.queryAll('[data-grid-selected="true"]').length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("enters the controls of a cell with Enter and leaves them with Escape", () => {
    let pressCount = 0;
    const tree = DomTestController.renderWeb(
      stockTable({
        gridNavigation: true,
        selectable: true,
        columns: [
          ...STOCK_COLUMNS,
          {
            id: "open",
            header: "Open",
            editable: false,
            renderCell: ({ id }) =>
              createElement("button", {
                "data-testid": `open-${id}`,
                onKeyDown: () => {
                  pressCount += 1;
                },
              }),
          },
          {
            id: "comment",
            header: "Comment",
            renderCell: ({ id }) => createElement("input", { "data-testid": `comment-${id}` }),
          },
        ],
        onCellCommit: () => {
          assert.fail("nothing was edited");
        },
      }),
    );
    try {
      focus(tree, "st-cell-r1-open");
      assert.equal(press(tree, "Enter"), "open-r1");
      assert.equal(press(tree, "Enter"), "open-r1", "the button keeps its keys");
      assert.equal(press(tree, "ArrowDown"), "open-r1");
      assert.equal(pressCount, 2);
      assert.equal(press(tree, "Escape"), "cell-r1-open");
      assert.equal(press(tree, "ArrowDown"), "cell-r2-open");

      focus(tree, "comment-r2");
      assert.equal(press(tree, "Enter"), "comment-r2", "the text field is not replaced");
      press(tree, "a", { metaKey: true });
      assert.deepEqual(pickedRowIds(tree), [], "Command+A selects the text of the field");
      press(tree, "Escape");
      press(tree, "a", { metaKey: true });
      assert.equal(pickedRowIds(tree).length, 4);
    } finally {
      tree.unmount();
    }
  });

  await it("commits an edit once and moves on with Tab, and drops it with Escape", () => {
    const commits: string[] = [];
    const tree = DomTestController.renderWeb(
      stockTable({
        gridNavigation: true,
        onCellCommit: (rowId, columnId, value) => {
          commits.push(`${rowId} ${columnId} ${value}`);
        },
      }),
    );
    try {
      focus(tree, "st-cell-r1-name");
      assert.equal(press(tree, "Enter"), "editor-r1-name");
      assert.equal(tree.getByTestId("st-editor-r1-name").getAttribute("aria-label"), "Edit Name");
      assert.equal(press(tree, "Tab"), "cell-r1-amount");
      assert.deepEqual(commits, ["r1 name Item 1"]);

      assert.equal(press(tree, "F2"), "editor-r1-amount");
      assert.equal(press(tree, "Escape"), "cell-r1-amount");
      assert.deepEqual(commits, ["r1 name Item 1"]);

      press(tree, "F2");
      focus(tree, "st-sort-name");
      assert.equal(focusedId(tree), "sort-name", "the focus stays where it went");
      assert.deepEqual(commits, ["r1 name Item 1", "r1 amount 1"]);
      assert.equal(tree.query("input"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("copies and pastes blocks of cells as spreadsheets do", () => {
    const controller = new DataTableController<StockRow>({
      columns: STOCK_COLUMNS,
      rows: STOCK,
      getRowId: readId,
    });
    controller.focusCell(1, 0, false);
    controller.focusCell(2, 1, true);
    assert.equal(controller.readRangeText(), "Item 1\t1\nItem 2\t0");

    const columns = STOCK_COLUMNS.map((column) =>
      column.id === "amount" ? { ...column, editable: false } : column,
    );
    const edits = controller.resolvePastedCells("A\t7\tHere\r\nB\t8\tThere\r\n", columns);
    assert.deepEqual(
      edits.map(({ columnId, rowId, value }) => `${rowId} ${columnId} ${value}`),
      ["r1 name A", "r1 site Here", "r2 name B", "r2 site There"],
    );
    assert.equal(controller.resolvePastedCells("1\n2\n3\n4\n5", columns).length, 3);
  });

  await it("follows the reading direction and stops at the edges", () => {
    const grid = { rowCount: 9, columnCount: 3, pageRowCount: 4, isRtl: false };
    const from = { rowIndex: 1, columnIndex: 1 };
    const move = DataTableController.resolveCellMove;
    assert.deepEqual(move({ key: "ArrowRight" }, from, grid), { rowIndex: 1, columnIndex: 2 });
    assert.deepEqual(move({ key: "ArrowRight" }, from, { ...grid, isRtl: true }), {
      rowIndex: 1,
      columnIndex: 0,
    });
    assert.deepEqual(move({ key: "PageUp" }, from, grid), { rowIndex: 0, columnIndex: 1 });
    assert.deepEqual(move({ key: "End", ctrlKey: true }, from, grid), {
      rowIndex: 8,
      columnIndex: 2,
    });
    assert.equal(move({ key: "ArrowDown", altKey: true }, from, grid), null);
    assert.equal(move({ key: "a" }, from, grid), null);
  });

  await it("leaves room for columns that are out of view, whatever their widths", () => {
    assert.deepEqual(columnSlots(null, []), ["a", "b", "c", "d", "e"]);
    assert.deepEqual(columnSlots({ startIndex: 2, endIndex: 3 }, []), [
      "a2",
      "20",
      "c4",
      "d5",
      "50",
    ]);
    assert.deepEqual(columnSlots({ startIndex: 1, endIndex: 1 }, ["e"]), ["a2", "b3", "70", "e6"]);
  });
});

await describe("DataTable with nested rows", async () => {
  await it("opens, enters, and leaves nested rows with the arrow keys", () => {
    const tree = DomTestController.renderWeb(
      stockTable({ rows: NESTED_STOCK, getSubRows: readParts, selectable: true }),
    );
    try {
      assert.equal(tree.getByTestId("st-grid").getAttribute("role"), "treegrid");
      assert.deepEqual(tabStops(tree, "row"), ["row-desk"]);
      focus(tree, "st-row-desk");
      assert.equal(press(tree, "ArrowRight"), "row-desk");
      assert.deepEqual(shownRowIds(tree), ["desk", "top", "leg", "chair"]);
      assert.equal(press(tree, "ArrowRight"), "row-top");
      assert.equal(press(tree, "ArrowDown"), "row-leg");
      press(tree, " ");
      assert.deepEqual(pickedRowIds(tree), ["leg"]);
      assert.equal(press(tree, "ArrowLeft"), "row-desk");
      assert.equal(press(tree, "End"), "row-chair");
      assert.deepEqual(tabStops(tree, "row"), ["row-chair"]);
      assert.equal(press(tree, "Home"), "row-desk");
      press(tree, "ArrowLeft");
      assert.deepEqual(shownRowIds(tree), ["desk", "chair"]);
      assert.equal(press(tree, "Enter"), "row-desk");
      assert.equal(shownRowIds(tree).length, 4);
    } finally {
      tree.unmount();
    }
  });

  await it("moves by cells and opens rows from the first column with grid navigation", () => {
    const tree = DomTestController.renderWeb(
      stockTable({ rows: NESTED_STOCK, getSubRows: readParts, gridNavigation: true }),
    );
    try {
      focus(tree, "st-cell-desk-name");
      assert.equal(press(tree, "ArrowRight"), "cell-desk-name", "opens the row");
      assert.equal(press(tree, "ArrowRight"), "cell-desk-amount");
      assert.equal(press(tree, "ArrowLeft"), "cell-desk-name");
      assert.equal(press(tree, "ArrowDown"), "cell-top-name");
      assert.equal(press(tree, "ArrowLeft"), "cell-desk-name", "leads to the parent row");
      assert.equal(press(tree, "Enter"), "cell-desk-name", "closes the row");
      assert.deepEqual(shownRowIds(tree), ["desk", "chair"]);
      click(tree, "st-tree-toggle-desk");
      assert.equal(focusedId(tree), "cell-desk-name");
      assert.equal(shownRowIds(tree).length, 4);
    } finally {
      tree.unmount();
    }
  });

  await it("selects, sorts, and exports nested rows with their parents", () => {
    const model = new DataTableModel<StockRow>({
      columns: STOCK_COLUMNS,
      rows: NESTED_STOCK,
      getRowId: readId,
      getSubRows: readParts,
      selectable: true,
    });
    assert.deepEqual(model.toggleSelectAll(), ["desk", "top", "leg", "chair"]);
    assert.equal(model.getState().selectAllChecked, true);
    model.toggleRowSelection("leg", false, null);
    assert.equal(model.getState().selectAllChecked, "mixed");

    model.toggleTreeRow("desk");
    model.toggleSort("name", false);
    assert.deepEqual(
      model.getState().rowEntries.map((entry) => entry.rowId),
      ["chair", "desk", "leg", "top"],
    );
    assert.deepEqual(model.exportCsv().split("\n"), [
      "Name,Amount,Site",
      "Chair,2,",
      "Desk,1,",
      "Leg,4,",
      "Top,1,",
    ]);
  });
});

await describe("DataTableModel", async () => {
  await it("keeps the active row when others come and go, or takes its neighbor", () => {
    const options = { columns: STOCK_COLUMNS, getRowId: readId };
    const model = new DataTableModel<StockRow>({ ...options, rows: STOCK });
    model.setActiveCell({ rowId: "r1", columnId: "name" }, false);
    model.setEditingCell({ rowId: "r1", columnId: "name" });

    const added = [{ id: "new", name: "New", amount: 5 }, ...STOCK];
    model.syncOptions({ ...options, rows: added });
    assert.equal(model.getState().activeRowId, "r1");
    assert.equal(model.getState().editingCell?.rowId, "r1");

    model.syncOptions({ ...options, rows: added.filter((row) => row.id !== "r1") });
    assert.equal(model.getState().activeRowId, "r2");
    assert.equal(model.getState().editingCell, null);

    model.syncOptions({ ...options, rows: [] });
    assert.equal(model.getState().activeRowId, null);
  });

  await it("selects ranges in the order in which the rows are shown", () => {
    const model = new DataTableModel<StockRow>({
      columns: STOCK_COLUMNS,
      rows: STOCK,
      getRowId: readId,
      selectable: true,
    });
    model.commitRowOrder(["r3", "r0", "r2", "r1"], "r3");
    model.toggleRowSelection("r3", false, null);
    assert.deepEqual(model.toggleRowSelection("r0", true, "r3"), ["r3", "r0"]);
    assert.deepEqual(model.exportCsv().split("\n").slice(1, 3), [
      "Item 3,1,Site 3",
      "Item 0,0,Site 0",
    ]);
  });

  await it("renders wide tables in part, with columns of different widths", () => {
    const columns = Array.from({ length: 30 }, (_column, index) => ({
      id: `c${String(index)}`,
      header: `Column ${String(index)}`,
      widthPx: index < 10 ? 300 : 100,
    }));
    const model = new DataTableModel<StockRow>({ columns, rows: STOCK, getRowId: readId });
    assert.deepEqual(model.getState().columnWindow, { startIndex: 0, endIndex: 5 });
    assert.equal(model.getState().totalTableWidth, 5000);

    const view = { offsetY: 0, contentWidth: 5000, viewportWidth: 600 };
    model.updateScroll({ ...view, offsetX: 3100 });
    assert.deepEqual(model.getState().columnWindow, { startIndex: 8, endIndex: 19 });
    assert.equal(model.getState().showLeftShadow, true);
    // Browsers count backwards from zero on right-to-left pages.
    model.updateScroll({ ...view, offsetX: -4400 });
    assert.deepEqual(model.getState().columnWindow, { startIndex: 21, endIndex: 29 });
    assert.equal(model.getState().showRightShadow, false);
  });
});
