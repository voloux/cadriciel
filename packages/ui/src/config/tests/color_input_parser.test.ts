import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ColorInputParser, ConfigController } from "../../../dist/config/index.js";
import { ColorSpaceController } from "../../../dist/tokens/index.js";

function toHex(color: string): string {
  return ColorSpaceController.oklchToSrgbHex(ColorSpaceController.parseToOklch(color));
}

await describe("ColorInputParser", async () => {
  await it("reads the same color from every way to write it in CSS", () => {
    const notations = {
      "#336699": ["#369", "  #336699 ", "#336699FF", "rgb(51, 102, 153)", "RGB(51 102 153)"],
      "#33669980": ["rgba(51,102,153,.502)", "rgb(51 102 153/50.2%)", "rgb(20%, 40%, 60%, 0.502)"],
      "#ff0000": ["hsl(0 100% 50%)", "hsl(1turn 100 50)", "hsla(-360deg, 100%, 50%, 1)"],
      "#4ba3f7": ["oklch(.7 .15 250)", "oklch(70% 37.5% 250deg)", "OKLCH(7e-1 0.15 250)"],
      "#ffffff": ["oklch(1 0 none)", "rgb(300 255 255)", "hsl(none none 100%)"],
    };
    for (const [hex, colors] of Object.entries(notations)) {
      for (const color of colors) {
        assert.ok(ConfigController.isValidColorInput(color), color);
        assert.equal(toHex(color), hex, color);
      }
    }
    assert.deepEqual(ColorInputParser.parse("hsl(.5turn 40% 30% / 5%)"), {
      space: "hsl",
      channels: [180, 40, 30],
      alpha: 0.05,
    });
  });

  await it("refuses what is no color or not one of the four formats", () => {
    for (const color of [
      "",
      "#12345",
      "336699",
      "white",
      "transparent",
      "var(--brand)",
      "rgb(1, 2)",
      "rgb(1 2 3 4)",
      "rgb(1. 2 3)",
      "rgb(1deg 2 3)",
      "hsl(10% 20% 30%)",
      "oklch(0.7, 0.1, 250)",
      "oklch(0.7 0.1 250 / 1turn)",
      "lab(50 20 30)",
      "rgb(1 2 3);",
    ]) {
      assert.equal(ColorInputParser.parse(color), undefined, color);
      assert.equal(ConfigController.isValidColorInput(color), false, color);
      assert.throws(() => ColorSpaceController.parseToOklch(color), TypeError, color);
    }
    assert.equal(ConfigController.isValidColorInput(123), false);
  });
});
