import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { WebStyleNormalizer } from "../../../../dist/core/mvc/index.js";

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
