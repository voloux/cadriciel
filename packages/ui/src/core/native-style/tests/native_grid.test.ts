import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, Fragment } from "react";

import {
  NativeFlowResolver,
  NativeGridController,
  NativeGridTemplateParser,
} from "../../../../dist/core/native-style/index.js";

import type {
  NativeFlow,
  NativeGridPlan,
  NativeGridStyle,
} from "../../../../dist/core/native-style/index.js";

function planOf(style: NativeGridStyle): NativeGridPlan {
  const plan = NativeGridController.plan({ display: "grid", ...style });
  assert.ok(plan !== undefined, `Expected columns for ${JSON.stringify(style)}`);
  return plan;
}

function isColumn(gridTemplateColumns: string): boolean {
  return NativeGridController.isColumn(planOf({ gridTemplateColumns }));
}

function gridItem(key: string, style?: object): ReturnType<typeof createElement> {
  return createElement("i", { key, style });
}

await describe("NativeGridTemplateParser", async () => {
  await it("reads fixed, shared, percentage, and content columns", () => {
    assert.deepEqual(NativeGridTemplateParser.parse("28px 1fr 2rem auto 25%"), {
      tracks: [
        { kind: "fixed", value: 28 },
        { kind: "flex", value: 1 },
        { kind: "fixed", value: 32 },
        { kind: "content", value: 0 },
        { kind: "percent", value: 25 },
      ],
    });
    assert.deepEqual(NativeGridTemplateParser.parse("repeat(2, minmax(0, 1fr))"), {
      tracks: [
        { kind: "flex", value: 1 },
        { kind: "flex", value: 1 },
      ],
    });
  });

  await it("reads columns that repeat as often as they fit", () => {
    const fit = NativeGridTemplateParser.parse("repeat(auto-fit, minmax(240px, 1fr))");
    assert.equal(fit?.minColumnWidth, 240);
    assert.equal(fit.collapsesEmptyTracks, true);
    const fill = NativeGridTemplateParser.parse("repeat(auto-fill, minmax(min(100%, 64px), 1fr))");
    assert.equal(fill?.minColumnWidth, 64);
    assert.notEqual(fill.collapsesEmptyTracks, true);
  });

  await it("gives up on templates it cannot read", () => {
    for (const template of [undefined, "", "subgrid", "1fr calc(100% - 8px)"]) {
      assert.equal(NativeGridTemplateParser.parse(template), undefined, String(template));
    }
  });

  await it("reads how many columns an item covers", () => {
    assert.equal(NativeGridTemplateParser.parseSpan("span 2", 3), 2);
    assert.equal(NativeGridTemplateParser.parseSpan("span 9", 3), 3);
    assert.equal(NativeGridTemplateParser.parseSpan("1 / -1", 3), 3);
    assert.equal(NativeGridTemplateParser.parseSpan("1 / 3", 3), 2);
    assert.equal(NativeGridTemplateParser.parseSpan("2", 3), 1);
    assert.equal(NativeGridTemplateParser.parseSpan(undefined, 3), 1);
  });
});

await describe("NativeGridController", async () => {
  await it("only plans grids with columns", () => {
    assert.equal(NativeGridController.plan(undefined), undefined);
    assert.equal(
      NativeGridController.plan({ display: "flex", gridTemplateColumns: "1fr 1fr" }),
      undefined,
    );
    assert.equal(NativeGridController.plan({ display: "grid" }), undefined);
    assert.equal(
      NativeGridController.plan({ display: "grid", gridTemplateColumns: "auto" }),
      undefined,
    );
    const plan = planOf({ gridTemplateColumns: "1fr 1fr", gap: "8px", rowGap: 4 });
    assert.equal(plan.columnGap, 8);
    assert.equal(plan.rowGap, 4);
  });

  await it("shares the width in percent unless the columns depend on their content", () => {
    const thirds = planOf({ gridTemplateColumns: "repeat(3, 1fr)" });
    assert.equal(NativeGridController.hasSharedWidth(thirds), true);
    assert.equal(NativeGridController.resolvePercentWidth(thirds, 3, 0, 1), "33.3333%");
    assert.equal(NativeGridController.resolvePercentWidth(thirds, 3, 0, 3), "100%");
    const mixed = planOf({ gridTemplateColumns: "40% 1fr 2fr" });
    assert.equal(NativeGridController.resolvePercentWidth(mixed, 3, 0, 1), "40%");
    assert.equal(NativeGridController.resolvePercentWidth(mixed, 3, 2, 1), "40%");
    const hugging = planOf({ gridTemplateColumns: "1fr 1fr", width: "max-content" });
    assert.equal(NativeGridController.hasSharedWidth(hugging), false);
  });

  await it("tells a single column from columns that share the width", () => {
    assert.equal(isColumn("minmax(0, 1fr)"), true);
    assert.equal(isColumn("1fr 1fr"), false);
    assert.equal(isColumn("minmax(0, 200px)"), false);
    // Has more columns as soon as there is room for them.
    assert.equal(isColumn("repeat(auto-fit, minmax(100px, 1fr))"), false);
  });

  await it("gives columns of a known width a row of their own", () => {
    const plan = planOf({ gridTemplateColumns: "28px 1fr 28px", gap: 4 });
    assert.equal(NativeGridController.hasSharedWidth(plan), false);
    assert.deepEqual(NativeGridController.resolveFlexWidth(plan, 0, 1), {
      width: 28,
      flexShrink: 0,
    });
    assert.deepEqual(NativeGridController.resolveFlexWidth(plan, 1, 1), {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
    });
  });

  await it("lets fixed columns with a smaller minimum give in", () => {
    const plan = planOf({ gridTemplateColumns: "repeat(2, minmax(8px, 48px)) 20px", gap: 4 });
    assert.deepEqual(NativeGridController.resolveFlexWidth(plan, 0, 1), {
      width: 48,
      minWidth: 8,
      maxWidth: "100%",
      flexShrink: 1,
    });
    assert.deepEqual(NativeGridController.resolveFlexWidth(plan, 0, 2), {
      width: 100,
      minWidth: 20,
      maxWidth: "100%",
      flexShrink: 1,
    });
    assert.deepEqual(NativeGridController.resolveFlexWidth(plan, 2, 1), {
      width: 20,
      flexShrink: 0,
    });
  });

  await it("tells the items of a grid how large their cell is", () => {
    const grid = NativeFlowResolver.resolve({ display: "grid" });
    const cellOf = (style: NativeGridStyle, column: number, span = 1): NativeFlow =>
      NativeGridController.resolveCellFlow(planOf(style), grid, { column, span });
    const label = { gridTemplateColumns: "auto 1fr" };
    assert.equal(cellOf(label, 0).hugsWidth, true);
    assert.equal(cellOf(label, 1).hugsWidth, false);
    assert.equal(cellOf(label, 0, 2).hugsWidth, false);
    assert.equal(cellOf({ ...label, width: "max-content" }, 1).hugsWidth, true);
    assert.equal(cellOf({ gridTemplateColumns: "repeat(auto-fit, 80px)" }, 5).hugsWidth, false);
    assert.equal(cellOf(label, 0).cell, "filled");
    assert.equal(cellOf({ ...label, alignItems: "stretch" }, 0).cell, "filled");
    assert.equal(cellOf({ ...label, alignItems: "center" }, 0).cell, "aligned");
  });

  await it("counts the columns that fit, and leaves out empty ones for `auto-fit`", () => {
    const fit = planOf({ gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: 10 });
    const fill = planOf({ gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 10 });
    assert.equal(NativeGridController.countColumns(fit, 340, 8), 3);
    assert.equal(NativeGridController.countColumns(fit, 340, 2), 2);
    assert.equal(NativeGridController.countColumns(fill, 340, 2), 3);
    assert.equal(NativeGridController.countColumns(fit, 60, 8), 1);
  });

  await it("sorts out positioned children and places the others in rows", () => {
    const { before, items, after } = NativeGridController.collectItems([
      gridItem("glow", { position: "absolute" }),
      gridItem("a"),
      createElement(
        Fragment,
        { key: "more" },
        gridItem("b", { gridColumn: "span 2" }),
        gridItem("c"),
      ),
      gridItem("badge", { position: "absolute" }),
    ]);
    assert.equal(before.length, 1);
    assert.equal(after.length, 1);
    const cells = NativeGridController.placeItems(items, 2);
    assert.deepEqual(
      cells.map(({ row, column, span }) => [row, column, span]),
      [
        [0, 0, 1],
        [1, 0, 2],
        [2, 0, 1],
      ],
    );
    // Every row has all of its columns, so that the ones in the last row keep their width.
    const rows = NativeGridController.groupRows(cells, 2);
    assert.deepEqual(
      rows.map((row) => row.cells.length),
      [2, 1, 2],
    );
  });
});
