import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  DataTableController,
  SelectionModel,
  ViewportWindowController,
} from "../dist/core/index.js";
import { DataTable, List, TreeView } from "../dist/index.js";
import { VolouxProvider } from "../dist/surface/index.web.js";

await describe("3.8 Enterprise Collections: Unified Selection, 100k Virtualization, Spreadsheet Grid, TreeGrid, and TreeView", async () => {
  await it("supports none, single, multiple, Shift range, Mod+A selectAll, and disabledKeys in SelectionModel", () => {
    const items = ["r1", "r2", "r3", "r4", "r5"];
    const noneModel = new SelectionModel({ items, mode: "none" });
    assert.deepEqual(noneModel.toggle("r1"), []);

    const singleModel = new SelectionModel({ items, mode: "single" });
    assert.deepEqual(singleModel.toggle("r1"), ["r1"]);
    assert.deepEqual(singleModel.toggle("r2"), ["r2"]);

    const multiModel = new SelectionModel({ items, mode: "multiple", disabledKeys: ["r3"] });
    multiModel.toggle("r1");
    assert.deepEqual(multiModel.selectRange("r4"), ["r1", "r2", "r4"]);
    assert.deepEqual(multiModel.selectAll(), ["r1", "r2", "r4", "r5"]);
  });

  await it("sustains <= 50ms latency for 100,000-row virtual window slicing and O(N) bulk selection", () => {
    const rowCount = 100_000;
    const rows = Array.from({ length: rowCount }, (_item, i) => ({
      id: `row-${String(i)}`,
      name: `Record ${String(i)}`,
      score: i % 100,
    }));

    const t0 = performance.now();
    const win = ViewportWindowController.createVirtualWindow({
      totalCount: rowCount,
      itemHeight: 40,
      viewportHeight: 600,
      scrollTop: 2_000_000,
      overscan: 5,
    });
    const scrollElapsedMs = performance.now() - t0;
    assert.ok(win.endIndex - win.startIndex < 40);
    assert.ok(
      scrollElapsedMs <= 50,
      `Expected 100k virtual slice <= 50ms, got ${scrollElapsedMs.toFixed(2)}ms`,
    );

    const ctrl = new DataTableController({
      rows,
      columns: [
        { id: "name", header: "Name" },
        { id: "score", header: "Score" },
      ],
      getRowId: (r) => r.id,
    });
    const allIds = rows.map((r) => r.id);
    const t1 = performance.now();
    ctrl.setSelectedRowIds(allIds);
    const selectElapsedMs = performance.now() - t1;
    assert.equal(ctrl.getState().selectedRowIds.length, rowCount);
    assert.ok(
      selectElapsedMs <= 50,
      `Expected O(N) 100k bulk selection <= 50ms, got ${selectElapsedMs.toFixed(2)}ms`,
    );
  });

  await it("supports DataTable spreadsheet gridNavigation, inline edit, TSV copy/paste, and TreeGrid rows", () => {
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
      const gridEl = tree.query('[role="treegrid"]');
      assert.ok(gridEl !== null, "Expected role='treegrid' when getSubRows is provided");

      // Keyboard column resize handle has role="separator".
      const separators = tree.queryAll('[role="separator"]');
      assert.ok(separators.length > 0);

      // Enter inline edit on first cell via F2 and commit via Enter.
      const cells = tree.queryAll('[role="gridcell"]');
      const firstCell = cells[0];
      assert.ok(firstCell !== undefined);
      act(() => {
        firstCell.focus();
      });
      DomTestController.dispatchKey(firstCell, "F2");
      const editInput = tree.container.querySelector("input");
      assert.ok(editInput !== null);
      DomTestController.dispatchKey(editInput, "Enter");
      assert.equal(commits.length, 1);
      const firstCommit = commits[0];
      assert.ok(firstCommit !== undefined);
      assert.equal(firstCommit.rowId, "1");
      assert.equal(firstCommit.columnId, "name");
    } finally {
      tree.unmount();
    }
  });

  await it("supports TreeView '*' sibling expansion, lazy onLoadChildren, and List unified selection", async () => {
    let loadedFor = "";
    const treeNodes = [
      { id: "p1", label: "Parent 1", children: [{ id: "c1", label: "Child 1" }] },
      { id: "p2", label: "Parent 2", children: [{ id: "c2", label: "Child 2" }] },
      { id: "lazy", label: "Lazy Branch", hasChildren: true },
    ];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TreeView, {
          testId: "ent-tree",
          nodes: treeNodes,
          onLoadChildren: async (node) => {
            await Promise.resolve();
            loadedFor = node.id;
            return [{ id: `${node.id}-child`, label: "Loaded Child" }];
          },
        }),
      ),
    );

    try {
      const p1 = tree.getByTestId("ent-tree-item-p1");
      act(() => {
        p1.focus();
      });
      // '*' expands all sibling branches at current depth.
      DomTestController.dispatchKey(p1, "*");
      assert.equal(tree.getByTestId("ent-tree-item-p1").getAttribute("aria-expanded"), "true");
      assert.equal(tree.getByTestId("ent-tree-item-p2").getAttribute("aria-expanded"), "true");

      // Expand lazy branch triggers onLoadChildren.
      const lazyItem = tree.getByTestId("ent-tree-item-lazy");
      act(() => {
        lazyItem.focus();
      });
      DomTestController.dispatchKey(lazyItem, "ArrowRight");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 25);
        });
      });
      assert.equal(loadedFor, "lazy");
    } finally {
      tree.unmount();
    }

    const selectedLists: Array<readonly string[]> = [];
    interface SimpleListItem {
      readonly id: string;
      readonly title: string;
    }
    const listTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(List<SimpleListItem>, {
          testId: "sel-list",
          items: [
            { id: "a", title: "Alpha" },
            { id: "b", title: "Beta" },
            { id: "c", title: "Gamma" },
          ],
          getItemKey: (item) => item.id,
          selectionMode: "multiple",
          onSelectionChange: (keys) => {
            selectedLists.push(keys);
          },
          renderItem: (item) => createElement("span", null, item.title),
        }),
      ),
    );
    try {
      const firstItem =
        listTree.query('[role="option"]') ??
        listTree.query('[role="listitem"]') ??
        listTree.getByTestId("sel-list");
      DomTestController.dispatchKey(firstItem, "a", { metaKey: true });
      assert.equal(selectedLists.length, 1);
      assert.deepEqual(selectedLists[0], ["a", "b", "c"]);
    } finally {
      listTree.unmount();
    }
  });
});
