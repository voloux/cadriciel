import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DataTableController, DataTableModel } from "../../../../dist/core/data-table/index.js";
import { ViewportWindowController } from "../../../../dist/core/geometry/index.js";

await describe("@voloux/ui/core/data-table", async () => {
  await it("handles multi-column sorting and CSV export", () => {
    const table = new DataTableController({
      rows: [
        { id: "1", name: "Beta", score: 20 },
        { id: "2", name: "Alpha", score: 20 },
        { id: "3", name: "Gamma", score: 10 },
      ],
      columns: [
        { id: "name", header: "Name" },
        { id: "score", header: "Score" },
      ],
      getRowId: (row) => row.id,
    });

    table.toggleSort("score");
    table.toggleSort("name", true);
    assert.equal(table.getRows()[0]?.name, "Gamma");
    assert.equal(table.getRows()[1]?.name, "Alpha");
    assert.equal(table.getRows()[2]?.name, "Beta");
    assert.ok(table.exportCsv().startsWith("Name,Score\n"));
  });

  await it("sorts and exports rows that are given to it, such as nested ones", () => {
    const table = new DataTableModel({
      rows: [{ id: "1", name: "Desk" }],
      columns: [{ id: "name", header: "Name" }],
      getRowId: (row) => row.id,
    });
    const parts = [
      { id: "2", name: "Top" },
      { id: "3", name: "Leg" },
    ];
    assert.deepEqual(table.sortRows(parts), parts, "without a sort they stay in order");
    table.toggleSort("name", false);
    const sorted = table.sortRows(parts);
    assert.deepEqual(
      sorted.map((row) => row.id),
      ["3", "2"],
    );
    assert.equal(table.exportCsv(sorted), "Name\nLeg\nTop");
  });

  await it("quotes CSV cells containing a bare carriage return", () => {
    const table = new DataTableController({
      rows: [{ id: "1", note: "line one\rline two" }],
      columns: [{ id: "note", header: "Note" }],
      getRowId: (row) => row.id,
    });

    assert.equal(table.exportCsv(), 'Note\n"line one\rline two"');
  });

  await it("neutralizes spreadsheet formulas in CSV exports without altering numeric or date values", () => {
    const table = new DataTableController<Record<string, unknown>>({
      rows: [
        { id: "1", note: '=HYPERLINK("https://example.test","Click")', amount: -12.5 },
        { id: "2", note: "+SUM(A1:A9)", amount: "-12.5" },
        { id: "3", note: "@cmd", amount: "+1e3" },
        { id: "4", note: "-2+3", amount: 10n },
        { id: "5", note: "plain, text", amount: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)) },
      ],
      columns: [
        { id: "note", header: "Note" },
        { id: "amount", header: "Amount" },
      ],
      getRowId: (row) => String(row["id"]),
    });

    assert.deepEqual(table.exportCsv().split("\n"), [
      "Note,Amount",
      `"'=HYPERLINK(""https://example.test"",""Click"")",-12.5`,
      "'+SUM(A1:A9),-12.5",
      "'@cmd,+1e3",
      "'-2+3,10",
      '"plain, text",2026-01-02T03:04:05.000Z',
    ]);
  });

  await it("sustains fast 100,000-row virtual slicing and O(N) bulk selection", () => {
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
    assert.ok(scrollElapsedMs <= 50, `Expected <= 50ms, got ${scrollElapsedMs.toFixed(2)}ms`);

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
    assert.ok(selectElapsedMs <= 250, `Expected <= 250ms, got ${selectElapsedMs.toFixed(2)}ms`);
  });
});
