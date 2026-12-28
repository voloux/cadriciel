import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { WebStyleNormalizer } from "../../../../dist/core/mvc/index.js";

/** Every way to give the sides of a box, with its values. */
const PADDINGS: ReadonlyArray<readonly [string, string]> = [
  ["padding", "1px 2px 3px 4px"],
  ["paddingBlock", "5px 6px"],
  ["paddingInline", "7px 8px"],
  ["paddingTop", "9px"],
  ["paddingRight", "10px"],
  ["paddingBottom", "11px"],
  ["paddingLeft", "12px"],
  ["paddingBlockStart", "13px"],
  ["paddingBlockEnd", "14px"],
  ["paddingInlineStart", "15px"],
  ["paddingInlineEnd", "16px"],
];

/** The four sides a browser paints, `[top, right, bottom, left]`, when later entries win. */
function paintSides(
  entries: ReadonlyArray<readonly [string, unknown]>,
  isRtl: boolean,
): readonly string[] {
  const sides = ["0", "0", "0", "0"];
  const [start, end] = isRtl ? [1, 3] : [3, 1];
  const positions: Readonly<Record<string, readonly number[]>> = {
    padding: [0, 1, 2, 3],
    paddingBlock: [0, 2],
    paddingInline: [start, end],
    paddingTop: [0],
    paddingRight: [1],
    paddingBottom: [2],
    paddingLeft: [3],
    paddingBlockStart: [0],
    paddingBlockEnd: [2],
    paddingInlineStart: [start],
    paddingInlineEnd: [end],
  };
  for (const [name, value] of entries) {
    const values = String(value).split(" ");
    for (const [index, position] of (positions[name] ?? []).entries()) {
      sides[position] = values[index] ?? values[0] ?? "";
    }
  }
  return sides;
}

/** Every way to put up to `limit` of the items in a row. */
function listOrders<Item>(items: readonly Item[], limit: number): ReadonlyArray<readonly Item[]> {
  return limit === 0
    ? [[]]
    : items.flatMap((item) =>
        [
          [],
          ...listOrders(
            items.filter((other) => other !== item),
            limit - 1,
          ),
        ].map((rest) => [item, ...rest]),
      );
}

await describe("WebStyleNormalizer", async () => {
  await it("strips undefined entries without expanding non-conflicting shorthands", () => {
    const result = WebStyleNormalizer.normalize({
      borderColor: "#111111",
      borderWidth: 1,
      gap: 12,
      rowGap: undefined,
      columnGap: undefined,
    });

    assert.equal(result.borderColor, "#111111");
    assert.equal(result.borderWidth, 1);
    assert.equal(result.gap, 12);
    assert.equal(Object.hasOwn(result, "rowGap"), false);
    assert.equal(Object.hasOwn(result, "columnGap"), false);
  });

  await it("expands conflicting border, radius, gap, and padding shorthands cleanly", () => {
    const result = WebStyleNormalizer.normalize({
      borderWidth: 0,
      borderBottomWidth: 1,
      borderStyle: "solid",
      borderBottomStyle: "dashed",
      borderColor: "#cccccc",
      borderBottomColor: "#000000",
      borderRadius: 12,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      gap: 16,
      rowGap: 24,
      padding: 12,
      paddingLeft: 8,
    });

    assert.equal(Object.hasOwn(result, "borderWidth"), false);
    assert.equal(result.borderTopWidth, 0);
    assert.equal(result.borderRightWidth, 0);
    assert.equal(result.borderLeftWidth, 0);
    assert.equal(result.borderBottomWidth, 1);

    assert.equal(Object.hasOwn(result, "borderStyle"), false);
    assert.equal(result.borderTopStyle, "solid");
    assert.equal(result.borderBottomStyle, "dashed");

    assert.equal(Object.hasOwn(result, "borderColor"), false);
    assert.equal(result.borderTopColor, "#cccccc");
    assert.equal(result.borderBottomColor, "#000000");

    assert.equal(Object.hasOwn(result, "borderRadius"), false);
    assert.equal(result.borderTopLeftRadius, 12);
    assert.equal(result.borderTopRightRadius, 12);
    assert.equal(result.borderBottomLeftRadius, 0);
    assert.equal(result.borderBottomRightRadius, 0);

    assert.equal(Object.hasOwn(result, "gap"), false);
    assert.equal(result.rowGap, 24);
    assert.equal(result.columnGap, 16);

    assert.equal(Object.hasOwn(result, "padding"), false);
    assert.equal(result.paddingTop, 12);
    assert.equal(result.paddingRight, 12);
    assert.equal(result.paddingBottom, 12);
    assert.equal(result.paddingLeft, 8);
  });

  await it("gives each side its own value of a shorthand with several values", () => {
    const result = WebStyleNormalizer.normalize({
      padding: "8px 14px",
      paddingLeft: 4,
      margin: "1px 2px 3px 4px",
      marginTop: 0,
      borderRadius: "8px 6px",
      borderBottomLeftRadius: 0,
      gap: "4px 12px",
      rowGap: 6,
    });
    assert.deepEqual(
      [result.paddingTop, result.paddingRight, result.paddingBottom, result.paddingLeft],
      ["8px", "14px", "8px", 4],
    );
    assert.deepEqual(
      [result.marginTop, result.marginRight, result.marginBottom, result.marginLeft],
      [0, "2px", "3px", "4px"],
    );
    assert.deepEqual(
      [
        result.borderTopLeftRadius,
        result.borderTopRightRadius,
        result.borderBottomRightRadius,
        result.borderBottomLeftRadius,
      ],
      ["8px", "6px", "8px", 0],
    );
    assert.deepEqual([result.rowGap, result.columnGap], [6, "12px"]);
  });

  await it("keeps physical and logical sides that stand next to a shorthand", () => {
    // `borderLeftWidth: 0` would be the same side again, and take the line away.
    assert.deepEqual(
      WebStyleNormalizer.normalize({
        borderWidth: 0,
        borderInlineStartWidth: 1,
        borderTopWidth: 1,
        boxSizing: "border-box",
      }),
      {
        borderInlineStartWidth: 1,
        borderTopWidth: 1,
        boxSizing: "border-box",
        borderBottomWidth: 0,
        borderInlineEndWidth: 0,
      },
    );

    assert.deepEqual(
      WebStyleNormalizer.normalize({ margin: 16, marginTop: 0, marginInlineEnd: 24 }),
      { marginTop: 0, marginInlineEnd: 24, marginBottom: 16, marginInlineStart: 16 },
    );
    assert.deepEqual(
      WebStyleNormalizer.normalize({ margin: 8, marginInline: "4px 12px", marginTop: 2 }),
      { marginInline: "4px 12px", marginTop: 2, marginBottom: 8 },
    );
    // From right to left, the start is on the right, so the left side keeps what it was given.
    assert.deepEqual(
      Object.entries(
        WebStyleNormalizer.normalize({ margin: 16, marginInlineStart: 24, marginLeft: 0 }),
      ),
      [
        ["marginTop", 16],
        ["marginBottom", 16],
        ["marginRight", 16],
        ["marginInlineStart", 24],
        ["marginLeft", 0],
      ],
    );
    assert.deepEqual(
      WebStyleNormalizer.normalize({
        borderRadius: 8,
        borderTopRightRadius: 0,
        borderEndStartRadius: 0,
      }),
      {
        borderTopRightRadius: 0,
        borderEndStartRadius: 0,
        borderTopLeftRadius: 8,
        borderEndEndRadius: 8,
      },
    );
    assert.deepEqual(
      WebStyleNormalizer.normalize({
        border: "none",
        borderInlineEndWidth: 2,
        borderInlineEndStyle: "solid",
        boxSizing: "border-box",
      }),
      {
        borderInlineEndWidth: 2,
        borderInlineEndStyle: "solid",
        boxSizing: "border-box",
        borderTopWidth: 0,
        borderBottomWidth: 0,
        borderInlineStartWidth: 0,
        borderTopStyle: "none",
        borderBottomStyle: "none",
        borderInlineStartStyle: "none",
      },
    );
  });

  await it("reads sides in the order in which they are given, as browsers do", () => {
    for (const given of listOrders(PADDINGS, 3)) {
      const style = Object.fromEntries(given);
      for (const isRtl of [false, true]) {
        const painted = paintSides(given, isRtl);
        const direction = isRtl ? "rtl" : "ltr";
        assert.deepEqual(
          paintSides(Object.entries(WebStyleNormalizer.normalize(style)), isRtl),
          painted,
          JSON.stringify(style),
        );
        assert.deepEqual(
          WebStyleNormalizer.readPadding(style, direction).map((side) => side ?? "0"),
          painted,
          JSON.stringify(style),
        );
      }
    }
  });

  await it("lets a later shorthand replace every part of it, whatever a component has given", () => {
    const own = {
      paddingInlineStart: 12,
      paddingBottom: 4,
      overflowX: "clip" as const,
      flexGrow: 1,
    };
    assert.deepEqual(
      WebStyleNormalizer.normalize({ ...own, padding: 32, overflow: "visible", flex: "none" }),
      { padding: 32, overflow: "visible", flex: "none", boxSizing: "border-box" },
    );
    assert.deepEqual(
      WebStyleNormalizer.normalize({
        borderTopWidth: 1,
        borderRadius: 4,
        backgroundColor: "#ffffff",
        outlineOffset: 2,
        outlineWidth: 2,
        border: "none",
        background: "none",
        outline: "none",
      }),
      {
        borderRadius: 4,
        outlineOffset: 2,
        border: "none",
        background: "none",
        outline: "none",
        boxSizing: "border-box",
      },
    );
  });

  await it("leaves out what only React Native needs", () => {
    const style = { flex: 1, minContentWidth: 80 };
    assert.deepEqual(WebStyleNormalizer.normalize(style), { flex: 1 });
  });

  await it("writes userSelect for Safari too, unless it is set apart", () => {
    assert.deepEqual(WebStyleNormalizer.normalize({ userSelect: "none" }), {
      userSelect: "none",
      WebkitUserSelect: "none",
    });
    assert.deepEqual(
      WebStyleNormalizer.normalize({ userSelect: "none", WebkitUserSelect: "text" }),
      { userSelect: "none", WebkitUserSelect: "text" },
    );
  });

  await it("puts a style on top of another one, where a repeated shorthand replaces the sides", () => {
    const base = { borderWidth: 1, borderTopWidth: 4, color: "red", padding: 0 };
    assert.deepEqual(
      WebStyleNormalizer.layer(base, { borderWidth: 2, color: undefined, paddingLeft: 3 }),
      { borderTopWidth: 4, borderWidth: 2, color: "red", padding: 0, paddingLeft: 3 },
    );
    assert.deepEqual(base, { borderWidth: 1, borderTopWidth: 4, color: "red", padding: 0 });

    const layered = WebStyleNormalizer.normalize(
      WebStyleNormalizer.layer(base, { borderWidth: 2 }),
    );
    assert.equal(layered.borderWidth, 2);
    assert.equal(Object.hasOwn(layered, "borderTopWidth"), false);
  });

  await it("sizes padded and bordered boxes with border-box and leaves other styles alone", () => {
    for (const style of [
      { padding: 8 },
      { paddingInlineStart: 8 },
      { borderWidth: 1 },
      { borderBlockEndWidth: 1 },
      { border: "1px solid" },
      { borderTop: "1px solid" },
    ]) {
      assert.equal(WebStyleNormalizer.normalize(style).boxSizing, "border-box");
    }
    for (const style of [
      { width: "100%", height: 20 },
      { borderRadius: 4, borderTopLeftRadius: 0 },
      { borderColor: "#111111", borderStyle: "solid" as const },
      { borderCollapse: "collapse" as const, borderSpacing: 0 },
    ]) {
      assert.equal(Object.hasOwn(WebStyleNormalizer.normalize(style), "boxSizing"), false);
    }
    assert.equal(
      WebStyleNormalizer.normalize({ padding: 8, boxSizing: "content-box" }).boxSizing,
      "content-box",
    );
  });
});
