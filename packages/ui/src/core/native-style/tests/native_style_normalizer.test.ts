import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  NativeFlowResolver,
  NativeLengthResolver,
  NativeStyleNormalizer,
} from "../../../../dist/core/native-style/index.js";

import type { NativeFlow } from "../../../../dist/core/native-style/index.js";

const BLOCK = NativeFlowResolver.resolve({});
const ROW = NativeFlowResolver.resolve({ display: "flex" });
const HUGGING_ROW = NativeFlowResolver.resolve({ display: "flex", width: "fit-content" });
const HUGGING_COLUMN = NativeFlowResolver.resolve({
  display: "flex",
  flexDirection: "column",
  width: "fit-content",
});
const TALL_COLUMN = NativeFlowResolver.resolve({
  display: "flex",
  flexDirection: "column",
  height: 400,
});
const SCROLLING_ROW = NativeFlowResolver.resolve({ display: "flex", overflowX: "auto" });
const WRAPPING_ROW = NativeFlowResolver.resolve({ display: "flex", flexWrap: "wrap" });

function linesOf(alignItems: string): NativeFlow {
  return NativeFlowResolver.resolve({ display: "flex", flexWrap: "wrap", alignItems });
}

function viewStyleOf(style: object, flow?: NativeFlow): Record<string, unknown> {
  return NativeStyleNormalizer.normalize(style, "ltr", undefined, flow).viewStyle;
}

await describe("NativeStyleNormalizer", async () => {
  await it("maps logical properties and lets single sides win over `inset`", () => {
    assert.deepEqual(
      viewStyleOf({ insetInlineStart: 4, marginInlineEnd: "8px", paddingBlock: 2 }),
      { start: 4, marginEnd: 8, paddingVertical: 2 },
    );
    assert.deepEqual(viewStyleOf({ inset: 0, top: 12 }), { right: 0, bottom: 0, left: 0, top: 12 });
  });

  await it("keeps left and right where they are when the layout is mirrored", () => {
    const style = { left: 0, marginRight: 8, borderTopLeftRadius: 6, paddingInlineStart: 4 };
    assert.deepEqual(viewStyleOf(style), {
      left: 0,
      marginRight: 8,
      borderTopLeftRadius: 6,
      paddingStart: 4,
    });
    const mirrored = NativeStyleNormalizer.normalize(style, "rtl").viewStyle;
    assert.deepEqual(mirrored, { end: 0, marginStart: 8, borderTopEndRadius: 6, paddingStart: 4 });

    // The direction of the container counts, not the one of the page.
    const flow = NativeFlowResolver.redirect(BLOCK, "rtl");
    assert.deepEqual(viewStyleOf(style, flow), mirrored);
  });

  await it("starts from the defaults of CSS", () => {
    assert.deepEqual(viewStyleOf({ display: "inline-flex" }), {
      display: "flex",
      flexDirection: "row",
    });
    assert.deepEqual(viewStyleOf({ position: "sticky", top: 0, insetInlineStart: 48 }), {
      position: "relative",
    });
    assert.deepEqual(viewStyleOf({ visibility: "hidden" }), { opacity: 0, pointerEvents: "none" });
    assert.deepEqual(viewStyleOf({ justifyContent: "safe center" }), { justifyContent: "center" });
    assert.deepEqual(viewStyleOf({ minWidth: 0 }), { minWidth: 0, flexShrink: 1 });
    assert.deepEqual(viewStyleOf({ minWidth: 0, flex: 1 }), { minWidth: 0, flex: 1 });
  });

  await it("does not align wrapping items by their baseline, which would cut off the last line", () => {
    assert.deepEqual(viewStyleOf({ display: "flex", flexWrap: "wrap", alignItems: "baseline" }), {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "flex-end",
      alignContent: "stretch",
    });
  });

  await it("gives each side its own value of a shorthand with several values", () => {
    assert.deepEqual(viewStyleOf({ padding: "8px 14px", paddingLeft: 4 }), {
      paddingTop: 8,
      paddingRight: 14,
      paddingBottom: 8,
      paddingLeft: 4,
    });
    assert.deepEqual(viewStyleOf({ marginInline: "2px auto" }), {
      marginStart: 2,
      marginEnd: "auto",
    });
    assert.deepEqual(viewStyleOf({ borderRadius: "8px 8px 0 0" }), {
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
      borderBottomRightRadius: 0,
      borderBottomLeftRadius: 0,
    });
    assert.deepEqual(viewStyleOf({ inset: "0 4px" }), { top: 0, right: 4, bottom: 0, left: 4 });
  });

  await it("passes shadows and transform origins on", () => {
    assert.deepEqual(viewStyleOf({ boxShadow: "0 0 0 3px #dfeaff", transformOrigin: "left" }), {
      boxShadow: "0 0 0 3px #dfeaff",
      transformOrigin: [0, "50%", 0],
    });
    assert.deepEqual(viewStyleOf({ boxShadow: "none" }), {});
    const variables = { "--ring": "#c9dbfd" };
    const ring = { boxShadow: "0 0 0 3px var(--ring, #ffffff)" };
    assert.deepEqual(NativeStyleNormalizer.normalize(ring, "ltr", variables).viewStyle, {
      boxShadow: "0 0 0 3px #c9dbfd",
    });
  });

  await it("keeps boxes that hug their content from being stretched by a column", () => {
    const column = NativeFlowResolver.resolve({ display: "flex", flexDirection: "column" });
    for (const width of ["fit-content", "max-content"]) {
      assert.deepEqual(viewStyleOf({ width }, column), { width, alignSelf: "flex-start" });
    }
    assert.deepEqual(viewStyleOf({ width: "fit-content", alignSelf: "center" }, column), {
      width: "fit-content",
      alignSelf: "center",
    });
    assert.equal(viewStyleOf({ width: "fit-content" }, ROW).alignSelf, undefined);
    assert.equal(
      viewStyleOf({ width: "fit-content", position: "absolute" }, column).alignSelf,
      undefined,
    );
  });

  await it("leaves out what React Native does not know", () => {
    assert.deepEqual(
      viewStyleOf({
        "--vx-accent": "#ffffff",
        borderInlineEndStyle: "solid",
        cursor: "pointer",
        gridTemplateColumns: "1fr",
        height: "min-content",
        maxWidth: "calc(100% - 8px)",
        overflowWrap: "anywhere",
        paddingInline: "inherit",
        transition: "opacity 1s",
        whiteSpace: "nowrap",
      }),
      {},
    );
  });

  await it("reads lengths that depend on the window", () => {
    const { viewStyle } = NativeStyleNormalizer.normalize(
      { maxHeight: "calc(100dvh - 48px)", width: "50vw" },
      "ltr",
      NativeLengthResolver.buildVariables({ width: 400, height: 800 }),
    );
    assert.deepEqual(viewStyle, { maxHeight: 752, width: 200 });
  });

  await it("draws gradients, except those that move", () => {
    const backgroundImage = "linear-gradient(#ffffff, #000000)";
    assert.deepEqual(viewStyleOf({ backgroundImage }), {
      experimental_backgroundImage: backgroundImage,
    });
    assert.deepEqual(viewStyleOf({ backgroundImage, animation: "vx-shimmer 1s infinite" }), {});
  });

  await it("reads transforms", () => {
    assert.deepEqual(viewStyleOf({ transform: "translate3d(4px, -50%, 0) scale(0.9)" }), {
      transform: [{ translateX: 4 }, { translateY: "-50%" }, { scale: 0.9 }],
    });
    assert.deepEqual(viewStyleOf({ transform: "rotate(45deg) scaleX(-1)" }), {
      transform: [{ rotate: "45deg" }, { scaleX: -1 }],
    });
  });

  await it("reads sides in the order in which they are given, as browsers do", () => {
    // React Native has an order of its own: start and end win over left and right.
    assert.deepEqual(viewStyleOf({ paddingInlineStart: 12, paddingLeft: 4 }), { paddingLeft: 4 });
    assert.deepEqual(viewStyleOf({ paddingLeft: 4, paddingInlineStart: 12 }), { paddingStart: 12 });
    assert.deepEqual(viewStyleOf({ insetInline: 0, left: 8 }), { end: 0, left: 8 });
    assert.deepEqual(viewStyleOf({ paddingInline: "8px 16px", paddingRight: 4 }), {
      paddingStart: 8,
      paddingRight: 4,
    });
    const rightToLeft = NativeStyleNormalizer.normalize(
      { marginInlineStart: 12, marginLeft: 4, borderEndEndRadius: 6, borderBottomLeftRadius: 0 },
      "rtl",
    );
    assert.deepEqual(rightToLeft.viewStyle, {
      marginStart: 12,
      marginEnd: 4,
      borderBottomEndRadius: 0,
    });
    // A shorthand that comes later replaces them all.
    assert.deepEqual(viewStyleOf({ paddingInlineStart: 12, paddingBottom: 4, padding: 32 }), {
      padding: 32,
    });
    assert.deepEqual(viewStyleOf({ paddingBottom: 4, padding: "8px 14px" }), {
      paddingTop: 8,
      paddingRight: 14,
      paddingBottom: 8,
      paddingLeft: 14,
    });
  });

  await it("reads the shorthands of `flex`", () => {
    // The later one of a shorthand and its parts wins.
    assert.deepEqual(viewStyleOf({ flexGrow: 0, flexShrink: 0, flex: 1 }), { flex: 1 });
    assert.deepEqual(viewStyleOf({ flex: 1, flexShrink: 0 }), { flex: 1, flexShrink: 0 });
    assert.deepEqual(viewStyleOf({ flex: "none" }), { flexGrow: 0, flexShrink: 0 });
    assert.deepEqual(viewStyleOf({ flex: "auto" }), { flexGrow: 1, flexShrink: 1 });
    assert.deepEqual(viewStyleOf({ flex: "2 0 120px" }), {
      flexGrow: 2,
      flexShrink: 0,
      flexBasis: 120,
    });
    assert.deepEqual(viewStyleOf({ flex: 1 }, ROW), { flex: 1 });
    assert.deepEqual(viewStyleOf({ flex: 1 }, HUGGING_ROW), { flexShrink: 1 });
  });

  await it("keeps the basis of the only flexible item in a row that wraps", () => {
    const label = { flex: "1 1 160px", minWidth: 0 };
    assert.deepEqual(viewStyleOf(label, ROW), {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 160,
      minWidth: 0,
    });
    // React Native takes any factor below 0.0001 for zero when it looks for that item.
    const wrapping = viewStyleOf(label, WRAPPING_ROW);
    assert.equal(wrapping.flexBasis, 160);
    assert.ok(Number(wrapping.flexShrink) > 0 && Number(wrapping.flexShrink) < 1e-4);
    assert.ok(Number(viewStyleOf({ minWidth: 0 }, WRAPPING_ROW).flexShrink) < 1e-4);
    assert.equal(viewStyleOf({ flexShrink: 0 }, WRAPPING_ROW).flexShrink, 0);
    assert.equal(viewStyleOf({ width: 40 }, WRAPPING_ROW).flexShrink, undefined);
  });

  await it("keeps an item as wide as its content needs, unless it has another limit", () => {
    const item = { flex: 1, minContentWidth: 80 };
    assert.deepEqual(viewStyleOf(item, ROW), { flex: 1, minWidth: 80 });
    assert.deepEqual(viewStyleOf({ ...item, minWidth: 0 }, ROW), { flex: 1, minWidth: 0 });
  });

  await it("starts items that share a wrapped line from their smallest width", () => {
    const { flexShrink, ...card } = viewStyleOf({ flex: 2, minWidth: 200 }, WRAPPING_ROW);
    assert.deepEqual(card, { flexGrow: 2, flexBasis: 200, minWidth: 200 });
    assert.ok(Number(flexShrink) > 0);
    assert.deepEqual(viewStyleOf({ flex: 1, minWidth: 0 }, WRAPPING_ROW), { flex: 1, minWidth: 0 });
    assert.deepEqual(viewStyleOf({ flex: 1 }, WRAPPING_ROW), { flex: 1 });
  });

  await it("moves items at the start of a wrapped line by their margin", () => {
    const button = { marginBlock: -7 };
    const moved = { marginVertical: -7, marginTop: 0, marginBottom: -14, top: -7 };
    assert.deepEqual(viewStyleOf(button, linesOf("flex-start")), moved);
    assert.deepEqual(viewStyleOf({ marginTop: 4, top: 2 }, linesOf("start")), {
      marginTop: 0,
      marginBottom: 4,
      top: 6,
    });
    assert.deepEqual(viewStyleOf(button, linesOf("center")), { marginVertical: -7 });
    assert.deepEqual(viewStyleOf(button, WRAPPING_ROW), { marginVertical: -7 });
    assert.deepEqual(viewStyleOf({ ...button, alignSelf: "flex-start" }, linesOf("center")), {
      ...moved,
      alignSelf: "flex-start",
    });
    assert.deepEqual(viewStyleOf({ marginInline: 4 }, linesOf("flex-start")), {
      marginHorizontal: 4,
    });
  });

  await it("keeps items from filling a container that is as wide as its content", () => {
    assert.deepEqual(viewStyleOf({ width: "100%" }, ROW), { width: "100%" });
    assert.deepEqual(viewStyleOf({ width: "100%" }, HUGGING_ROW), { flexShrink: 1 });
    assert.deepEqual(viewStyleOf({ width: "100%" }, HUGGING_COLUMN), { alignSelf: "stretch" });
    assert.deepEqual(viewStyleOf({ position: "absolute", width: "100%" }, HUGGING_ROW), {
      position: "absolute",
      width: "100%",
    });
    assert.deepEqual(viewStyleOf({ flexGrow: 1 }, HUGGING_ROW), {});
    // Such a row has room for the item's own width.
    assert.deepEqual(viewStyleOf({ flex: "1 1 160px" }, HUGGING_ROW), { flexShrink: 1 });
    assert.deepEqual(viewStyleOf({ flexBasis: 160 }, HUGGING_ROW), { flexBasis: 160 });
  });

  await it("keeps inline boxes as wide as their content in a block", () => {
    assert.deepEqual(viewStyleOf({ display: "inline-flex" }, BLOCK), {
      display: "flex",
      flexDirection: "row",
      alignSelf: "flex-start",
    });
    assert.equal(viewStyleOf({ display: "inline-flex" }, TALL_COLUMN).alignSelf, undefined);
    assert.equal(viewStyleOf({ display: "inline-flex", width: 40 }, BLOCK).alignSelf, undefined);
  });

  await it("takes heights in percent from containers with a height only", () => {
    assert.deepEqual(viewStyleOf({ height: "100%" }, TALL_COLUMN), {
      height: "100%",
      flexShrink: 1,
    });
    assert.deepEqual(viewStyleOf({ height: "100%" }, BLOCK), {});
    assert.deepEqual(viewStyleOf({ height: "100%", minHeight: 80 }, BLOCK), { minHeight: 80 });
    assert.deepEqual(viewStyleOf({ position: "absolute", height: "100%" }, BLOCK), {
      position: "absolute",
      height: "100%",
    });
  });

  await it("makes the items of a grid as tall as their cell, or aligns them in it", () => {
    const grid = NativeFlowResolver.resolve({ display: "grid" });
    const cell = NativeFlowResolver.resolveCell(grid, { fills: true, hugsWidth: false });
    const contentCell = NativeFlowResolver.resolveCell(grid, { fills: true, hugsWidth: true });
    assert.deepEqual(viewStyleOf({ padding: 8 }, cell), { padding: 8, flexGrow: 1 });
    assert.deepEqual(viewStyleOf({ height: "100%" }, cell), { flexGrow: 1, flexShrink: 1 });
    assert.deepEqual(viewStyleOf({ height: 40, flexBasis: 200 }, cell), { height: 40 });
    assert.deepEqual(viewStyleOf({ alignSelf: "start" }, cell), {});
    assert.deepEqual(viewStyleOf({ alignSelf: "center" }, cell), { marginVertical: "auto" });
    assert.deepEqual(viewStyleOf({ alignSelf: "end" }, cell), { marginTop: "auto" });
    assert.deepEqual(viewStyleOf({ justifySelf: "end", height: 40 }, cell), {
      alignSelf: "flex-end",
      height: 40,
    });
    assert.deepEqual(viewStyleOf({ width: "100%", height: 40 }, contentCell), {
      alignSelf: "stretch",
      height: 40,
    });
    assert.deepEqual(viewStyleOf({ position: "absolute", height: "100%" }, cell), {
      position: "absolute",
      height: "100%",
    });
  });

  await it("turns the basis of an item into its size where the container scrolls", () => {
    assert.deepEqual(viewStyleOf({ flexBasis: 260 }, SCROLLING_ROW), { width: 260 });
    assert.deepEqual(viewStyleOf({ flexBasis: 260 }, ROW), { flexBasis: 260 });
  });

  await it("leaves out limits that are none, and keeps what else can be none", () => {
    assert.deepEqual(viewStyleOf({ maxWidth: "none", maxHeight: "none", width: "150%" }), {
      width: "150%",
    });
    assert.deepEqual(viewStyleOf({ maxWidth: 300, pointerEvents: "none" }), {
      maxWidth: 300,
      pointerEvents: "none",
    });
  });
});
