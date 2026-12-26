import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeFlowResolver, SCREEN_FLOW } from "../../../../dist/core/native-style/index.js";

import type { NativeFlowStyle } from "../../../../dist/core/native-style/index.js";

const ROW = NativeFlowResolver.resolve({ display: "flex" });
const HUGGING_ROW = NativeFlowResolver.resolve({ display: "flex", width: "fit-content" });
const COLUMN = NativeFlowResolver.resolve({ display: "flex", flexDirection: "column" });
const TALL_COLUMN = NativeFlowResolver.resolve({
  display: "flex",
  flexDirection: "column",
  height: 400,
});
const SCROLLING_ROW = NativeFlowResolver.resolve({ display: "flex", overflowX: "auto" });
const BLOCK = NativeFlowResolver.resolve({});

function alignmentOf(style: NativeFlowStyle): string | undefined {
  return NativeFlowResolver.resolve(style).lineAlignment;
}

function hugsWidth(style: NativeFlowStyle, parent = SCREEN_FLOW): boolean {
  return NativeFlowResolver.resolve(style, parent).hugsWidth;
}

/** Whether the container has a height of its own, and whether it is as tall as its content. */
function readHeight(style: NativeFlowStyle, parent = SCREEN_FLOW): readonly [boolean, boolean] {
  const { ownsHeight, hugsHeight } = NativeFlowResolver.resolve(style, parent);
  return [ownsHeight, hugsHeight];
}

await describe("NativeFlowResolver", async () => {
  await it("reads the direction in which items follow each other", () => {
    assert.equal(ROW.axis, "row");
    assert.equal(COLUMN.axis, "column");
    assert.equal(BLOCK.axis, "column");
    assert.equal(NativeFlowResolver.resolve({ display: "grid" }).axis, "column");
    assert.equal(
      NativeFlowResolver.resolve({ display: "inline-flex", flexDirection: "row-reverse" }).axis,
      "row",
    );
  });

  await it("tells whether items go on in the next line", () => {
    assert.equal(alignmentOf({ display: "flex", flexWrap: "wrap" }), "stretch");
    assert.equal(
      alignmentOf({ display: "inline-flex", flexWrap: "wrap-reverse", alignItems: "center" }),
      "center",
    );
    assert.equal(alignmentOf({ display: "flex", flexWrap: "nowrap" }), undefined);
    assert.equal(alignmentOf({ display: "flex" }), undefined);
    assert.equal(alignmentOf({ flexWrap: "wrap" }), undefined);
  });

  await it("returns the same object for the same flow, so that its context stays the same", () => {
    const styleWithPadding = { display: "flex", padding: 4 };
    assert.equal(NativeFlowResolver.resolve(styleWithPadding), ROW);
    assert.notEqual(ROW, COLUMN);
  });

  await it("leaves the items of a box without a place in the layout to its parent", () => {
    for (const parent of [ROW, TALL_COLUMN, BLOCK]) {
      assert.equal(NativeFlowResolver.resolve({ display: "contents" }, parent), parent);
    }
  });

  await it("hands the writing direction down until a container has one of its own", () => {
    const mirrored = NativeFlowResolver.redirect(SCREEN_FLOW, "rtl");
    assert.equal(mirrored.direction, "rtl");
    const inside = NativeFlowResolver.resolve({ display: "flex" }, mirrored);
    assert.equal(inside.direction, "rtl");
    assert.equal(NativeFlowResolver.redirect(inside, undefined), inside);
    assert.equal(NativeFlowResolver.redirect(inside, "auto"), inside);
    // Code in a page that is read from right to left.
    assert.equal(NativeFlowResolver.redirect(inside, "ltr").direction, undefined);
    assert.equal(ROW.direction, undefined);
  });

  await it("tells whether items fill the container across the axis", () => {
    assert.equal(ROW.stretches, true);
    assert.equal(
      NativeFlowResolver.resolve({ display: "flex", alignItems: "center" }).stretches,
      false,
    );
    assert.equal(NativeFlowResolver.resolve({ alignItems: "center" }).stretches, true);
    assert.equal(
      NativeFlowResolver.resolve({ display: "grid", alignItems: "center" }).stretches,
      true,
    );
    assert.equal(
      NativeFlowResolver.resolve({ display: "grid", justifyItems: "center" }).stretches,
      false,
    );
  });

  await it("knows which containers are only as wide as their content", () => {
    assert.equal(hugsWidth({}), false);
    assert.equal(hugsWidth({ width: 200 }), false);
    assert.equal(hugsWidth({ width: "max-content" }), true);
    assert.equal(hugsWidth({ alignSelf: "center" }), true);
    assert.equal(hugsWidth({ alignSelf: "center", minWidth: 200 }), false);
    // An inline box is as wide as its content in a block, and an item like any other elsewhere.
    assert.equal(hugsWidth({ display: "inline-flex" }, BLOCK), true);
    assert.equal(hugsWidth({ display: "inline-flex" }, COLUMN), false);
    // Items of a row are, unless they share out its width.
    assert.equal(hugsWidth({}, ROW), true);
    assert.equal(hugsWidth({ flex: 1 }, ROW), false);
    assert.equal(hugsWidth({ flex: 1 }, HUGGING_ROW), true);
    // Nothing in a container without a width of its own has one.
    assert.equal(hugsWidth({ width: "100%" }, ROW), false);
    assert.equal(hugsWidth({ width: "100%" }, HUGGING_ROW), true);
    // Out of the flow, two opposite sides make a width.
    assert.equal(hugsWidth({ position: "absolute" }), true);
    assert.equal(hugsWidth({ position: "absolute", left: 0 }), true);
    assert.equal(hugsWidth({ position: "absolute", left: 0, right: 0 }), false);
    assert.equal(hugsWidth({ position: "fixed", inset: 0 }), false);
  });

  await it("knows which containers have a height of their own", () => {
    assert.deepEqual(readHeight({}), [false, true]);
    assert.deepEqual(readHeight({ height: 200 }), [true, false]);
    assert.deepEqual(readHeight({ height: "50%" }), [true, false]);
    assert.deepEqual(readHeight({ height: "50%" }, BLOCK), [false, true]);
    assert.deepEqual(readHeight({ aspectRatio: "16 / 9" }), [true, false]);
    assert.deepEqual(readHeight({ position: "absolute", top: 0, bottom: 0 }), [true, false]);
    assert.deepEqual(readHeight({ position: "absolute", top: 0 }), [false, true]);
    // Growing gives an item a share of the height, if the column has one.
    assert.deepEqual(readHeight({ flex: 1 }, TALL_COLUMN), [true, false]);
    assert.deepEqual(readHeight({ flex: 1 }, COLUMN), [false, true]);
    // A smallest height makes room, of which nobody knows how much it will be.
    assert.deepEqual(readHeight({ minHeight: 200 }), [false, false]);
    // The rows of a grid share out its height.
    assert.deepEqual(readHeight({ display: "grid", height: 200 }), [false, false]);
  });

  await it("lets items fill the cells of a grid unless they have another height", () => {
    const grid = NativeFlowResolver.resolve({ display: "grid" });
    const filled = NativeFlowResolver.resolveCell(grid, { fills: true, hugsWidth: false });
    const aligned = NativeFlowResolver.resolveCell(grid, { fills: false, hugsWidth: false });
    assert.equal(NativeFlowResolver.fillsCell({}, filled), true);
    assert.equal(NativeFlowResolver.fillsCell({ height: "100%" }, filled), true);
    assert.equal(NativeFlowResolver.fillsCell({}, aligned), false);
    assert.equal(NativeFlowResolver.fillsCell({}, COLUMN), false);
    for (const style of [
      { height: 40 },
      { aspectRatio: 1 },
      { alignSelf: "center" },
      { position: "absolute" },
    ]) {
      assert.equal(NativeFlowResolver.fillsCell(style, filled), false, JSON.stringify(style));
    }
    // What fills a cell has room to share out, for a footer at the bottom of each card.
    assert.deepEqual(readHeight({}, filled), [false, false]);
    assert.deepEqual(readHeight({}, aligned), [false, true]);
    assert.equal(hugsWidth({}, filled), false);
    assert.equal(hugsWidth({ alignSelf: "center" }, filled), false);
    assert.equal(hugsWidth({ justifySelf: "center" }, filled), true);
  });

  await it("starts flexible items from nothing only where there is a width to share out", () => {
    const fromContent = { flexBasis: "auto", flexGrow: 2, flexShrink: 1 };
    assert.deepEqual(NativeFlowResolver.resolveFlex(2, undefined), { flex: 2 });
    assert.deepEqual(NativeFlowResolver.resolveFlex(2, ROW), { flex: 2 });
    assert.deepEqual(NativeFlowResolver.resolveFlex(0, HUGGING_ROW), { flex: 0 });
    assert.deepEqual(NativeFlowResolver.resolveFlex(2, HUGGING_ROW), { flexShrink: 1 });
    assert.deepEqual(NativeFlowResolver.resolveFlex(2, COLUMN), { flexShrink: 1 });
    assert.deepEqual(NativeFlowResolver.resolveFlex(2, TALL_COLUMN), fromContent);
    assert.deepEqual(NativeFlowResolver.resolveFlex(2, SCROLLING_ROW), fromContent);
  });

  await it("takes percentages of a height the container has, and fills or ignores the others", () => {
    const resolve = NativeFlowResolver.resolveHeightPercentage;
    const roomy = NativeFlowResolver.resolve({ minHeight: 200 });
    const roomyRow = NativeFlowResolver.resolve({ display: "flex", minHeight: 200 });
    assert.deepEqual(resolve("height", "50%", TALL_COLUMN), { height: "50%", flexShrink: 1 });
    assert.deepEqual(resolve("height", "100%", COLUMN), {});
    assert.deepEqual(resolve("height", "100%", roomy), { flexGrow: 1, flexShrink: 1 });
    assert.deepEqual(resolve("minHeight", "100%", roomyRow), { alignSelf: "stretch" });
    assert.deepEqual(resolve("height", "50%", roomy), {});
  });
});
