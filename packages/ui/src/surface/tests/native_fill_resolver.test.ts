import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ThemeController } from "../../../dist/surface/index.web.js";
import { NativeFillResolver } from "../../../dist/surface/utils/native_fill_resolver.js";

await describe("NativeFillResolver", async () => {
  await it("translates the colors that React Native does not paint", () => {
    assert.equal(NativeFillResolver.resolve("oklch(0.7 0.15 250)"), "#4ba3f7");
    assert.equal(NativeFillResolver.resolve("oklch(0.7 0.15 250 / 50%)"), "#4ba3f780");
    assert.equal(NativeFillResolver.resolve("#2563eb"), "#2563eb");
    for (const fill of [undefined, "transparent", "var(--card)"]) {
      assert.equal(NativeFillResolver.resolve(fill), fill);
    }
  });

  await it("translates the configured fills of components wherever they are read", () => {
    const theme = ThemeController.resolveTheme(
      JSON.stringify({ defaults: { tokens: { cardBg: "oklch(.7 .15 250)", cardRadius: "8px" } } }),
      null,
      null,
      null,
      false,
    );
    const { config, tokens } = NativeFillResolver.resolveTheme(theme);
    assert.equal(config.defaults.tokens.cardBg, "#4ba3f7");
    assert.equal(config.defaults.tokens.cardRadius, "8px");
    assert.equal(config.defaults.tokens.inputBg, undefined);
    assert.equal(tokens.config, config);
    assert.equal(tokens.light, theme.tokens.light);

    const plain = ThemeController.resolveTheme(JSON.stringify({}), null, null, null, false);
    assert.equal(NativeFillResolver.resolveTheme(plain), plain);
  });
});
