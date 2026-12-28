import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { NativeTextStyleResolver } from "../../../../dist/core/native-style/index.js";

function alignmentOf(textAlign: string, direction: "ltr" | "rtl"): unknown {
  return NativeTextStyleResolver.extract({ textAlign }, direction).textAlign;
}

await describe("NativeTextStyleResolver", async () => {
  await it("reads the text part of a web style", () => {
    assert.deepEqual(
      NativeTextStyleResolver.extract({
        color: "#111111",
        fontFamily: "'Brand Sans', Inter, sans-serif",
        fontSize: "20px",
        fontVariantNumeric: "tabular-nums",
        fontWeight: 650,
        letterSpacing: "-0.02em",
        lineHeight: 1.4,
        textAlign: "start",
        textDecoration: "underline",
      }),
      {
        color: "#111111",
        fontFamily: "Brand Sans",
        fontSize: 20,
        fontVariant: ["tabular-nums"],
        fontWeight: "700",
        letterSpacing: -0.4,
        lineHeight: 28,
        textAlign: "left",
        textDecorationLine: "underline",
      },
    );
  });

  await it("leaves out keywords that take the value of the parent, and generic font families", () => {
    assert.deepEqual(
      NativeTextStyleResolver.extract({
        color: "inherit",
        fontFamily: "system-ui, sans-serif",
        textAlign: "match-parent",
      }),
      {},
    );
  });

  await it("reads the variables of the surface", () => {
    assert.deepEqual(
      NativeTextStyleResolver.extract({ color: "var(--vx-foreground, #000000)" }, "ltr", {
        "--vx-foreground": "#f8fafc",
      }),
      { color: "#f8fafc" },
    );
  });

  await it("aligns text by the direction of the layout, in which React Native flips left and right", () => {
    assert.equal(alignmentOf("start", "ltr"), "left");
    assert.equal(alignmentOf("end", "ltr"), "right");
    // "left" is the start of the line on React Native, whichever side that is.
    assert.equal(alignmentOf("start", "rtl"), "left");
    assert.equal(alignmentOf("end", "rtl"), "right");
    assert.equal(alignmentOf("left", "rtl"), "right");
    assert.equal(alignmentOf("right", "rtl"), "left");
    assert.equal(alignmentOf("center", "rtl"), "center");
  });

  await it("drops the line for an underline that is still transparent", () => {
    assert.deepEqual(
      NativeTextStyleResolver.extract({
        textDecoration: "underline",
        textDecorationColor: "transparent",
      }),
      { textDecorationLine: "none" },
    );
  });

  await it("hands the style down, without a line height that cuts off larger text", () => {
    const parent = NativeTextStyleResolver.inherit(null, {
      color: "#111111",
      fontSize: 14,
      lineHeight: 20,
      whiteSpace: "nowrap",
    });
    assert.equal(NativeTextStyleResolver.inherit(parent, { fontSize: 16 }).lineHeight, 20);
    const large = NativeTextStyleResolver.inherit(parent, { fontSize: 32 });
    assert.equal(large.lineHeight, undefined);
    assert.equal(large.color, "#111111");
    assert.equal(large.whiteSpace, "nowrap");
    assert.deepEqual(
      NativeTextStyleResolver.merge({ fontSize: 14, lineHeight: 20 }, { fontSize: 32 }),
      { fontSize: 32 },
    );
  });

  await it("hands the underline of a container down to its text", () => {
    const link = NativeTextStyleResolver.inherit(
      null,
      NativeTextStyleResolver.extract({ textDecoration: "underline" }),
    );
    const content = NativeTextStyleResolver.inherit(link, { fontSize: 14 });
    assert.deepEqual(NativeTextStyleResolver.resolve(content), {
      fontSize: 14,
      textDecorationLine: "underline",
    });

    const button = NativeTextStyleResolver.inherit(
      content,
      NativeTextStyleResolver.extract({ textDecoration: "none" }),
    );
    assert.equal(button.textDecorationLine, "none");
  });

  await it("resolves the inherited style without what `Text` does not know", () => {
    assert.equal(NativeTextStyleResolver.resolve(null), null);
    assert.deepEqual(
      NativeTextStyleResolver.resolve({ color: "#111111", fontWeight: 600, whiteSpace: "nowrap" }),
      { color: "#111111", fontWeight: "600" },
    );
  });

  await it("gives text that must not wrap a single line", () => {
    assert.equal(NativeTextStyleResolver.resolveLineLimit(undefined, "nowrap"), 1);
    assert.equal(NativeTextStyleResolver.resolveLineLimit(2, "nowrap"), 2);
    assert.equal(NativeTextStyleResolver.resolveLineLimit(undefined, "normal"), undefined);
  });

  await it("rounds weights to the steps React Native has", () => {
    assert.equal(NativeTextStyleResolver.resolveFontWeight(550), "600");
    assert.equal(NativeTextStyleResolver.resolveFontWeight(1000), "900");
    assert.equal(NativeTextStyleResolver.resolveFontWeight("bold"), "bold");
    assert.equal(NativeTextStyleResolver.resolveFontWeight(undefined), undefined);
  });

  await it("reads pixels and rems", () => {
    assert.equal(NativeTextStyleResolver.parsePixels("1.5rem"), 24);
    assert.equal(NativeTextStyleResolver.parsePixels("12px"), 12);
    assert.equal(NativeTextStyleResolver.parsePixels("-4"), -4);
    assert.equal(NativeTextStyleResolver.parsePixels(".875rem"), 14);
    assert.equal(NativeTextStyleResolver.parsePixels("-.5px"), -0.5);
    assert.equal(NativeTextStyleResolver.parsePixels("50%"), undefined);
    assert.equal(NativeTextStyleResolver.parsePixels(Number.NaN), undefined);
  });
});
