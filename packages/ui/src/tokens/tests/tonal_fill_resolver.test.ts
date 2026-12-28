import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController, validPresets } from "../../../dist/config/index.js";
import {
  ContrastGuardModel,
  OklchColorModel,
  TokenCompilerController,
  TonalFillResolver,
} from "../../../dist/tokens/index.js";

import type { PartialVolouxConfig } from "../../../dist/config/index.js";
import type { SchemeTokenSet } from "../../../dist/tokens/index.js";

const BRANDS = {
  black: "#111111",
  white: "#ffffff",
  navy: "#0b1f3a",
  blue: "#2563eb",
  green: "#16a34a",
  yellow: "#ffe600",
  gray: "#71717a",
} as const;
const LEVELS = ["subtle", "medium", "strong"] as const;
const TONES = ["neutral", "brand"] as const;

function compile(config: PartialVolouxConfig): readonly SchemeTokenSet[] {
  const tokens = TokenCompilerController.compile(ConfigController.resolve(config));
  return [tokens.light, tokens.dark];
}

function hueOf(color: string): number {
  return OklchColorModel.parseToOklch(color).h;
}

await describe("TonalFillResolver", async () => {
  await it("draws quiet shapes that stand out from the page and from cards for any brand", () => {
    const guard = new ContrastGuardModel("standard");
    for (const [name, brand] of Object.entries(BRANDS)) {
      for (const tokens of compile({ palette: { brand, neutral: "#71717a" } })) {
        const surfaces = [
          tokens.canvas,
          tokens.surface,
          tokens.surfaceRecessed,
          tokens.ramps.neutral.step3,
          tokens.ramps.brand.step3,
        ];
        for (const surface of surfaces) {
          for (const tone of TONES) {
            const label = `${name} ${tokens.scheme}: ${tone} on ${surface}`;
            const fills = TonalFillResolver.resolveOn(tokens, surface, "standard", tone);
            assert.equal(new Set(LEVELS.map((level) => fills[level])).size, 3, label);
            for (const level of LEVELS) {
              assert.ok(TonalFillResolver.isVisibleOn(fills[level], surface), label);
            }
            const ink = tone === "brand" ? tokens.ramps.brand.step11 : tokens.foregroundMuted;
            assert.ok(guard.passes(ink, fills.subtle), `${label}: ${ink} on ${fills.subtle}`);
          }
        }
      }
    }
  });

  await it("publishes fills that carry muted text and text in their own tone", () => {
    const deepRecess: PartialVolouxConfig = {
      palette: { brand: "#122645", neutral: "#56606d" },
      color: {
        canvas: { light: "#e2e9f2" },
        surface: { light: "#f7fafe" },
        surfaceRecessed: { light: "#ccd5df" },
        foregroundMuted: { light: "#6b6357" },
      },
    };
    const configs = [deepRecess, ...validPresets.map((preset) => ({ preset }))];
    for (const config of configs) {
      const { contrast } = ConfigController.resolve(config).color;
      const guard = new ContrastGuardModel(contrast);
      for (const tokens of compile(config)) {
        for (const surface of [tokens.canvas, tokens.surface, tokens.surfaceRecessed]) {
          const vars = TonalFillResolver.buildCssVars(tokens, surface, contrast);
          for (const tone of TONES) {
            for (const level of ["subtle", "medium"] as const) {
              const fill = vars[TonalFillResolver.CSS_VARS[tone][level]];
              assert.ok(fill !== undefined);
              for (const ink of [tokens.foregroundMuted, tokens.ramps[tone].step11]) {
                const label = `${config.preset ?? "brand"} ${tokens.scheme}: ${tone} ${level}`;
                assert.ok(guard.passes(ink, fill), `${label}: ${ink} on ${fill} on ${surface}`);
              }
            }
          }
        }
        for (const { step3, step4, step11 } of Object.values(tokens.ramps)) {
          assert.ok(guard.passes(step11, step3) && guard.passes(step11, step4));
        }
      }
    }
  });

  await it("keeps the steps of the ramp where they can be seen", () => {
    for (const tokens of compile({ preset: "flat" })) {
      const { neutral, brand } = tokens.ramps;
      assert.deepEqual(TonalFillResolver.resolveOn(tokens, tokens.canvas, "standard"), {
        subtle: neutral.step3,
        medium: neutral.step4,
        strong: neutral.step5,
      });
      assert.equal(
        TonalFillResolver.resolveOn(tokens, tokens.canvas, "standard", "brand").subtle,
        brand.step3,
      );
    }
  });

  await it("gives grays the tint of a cream page and leaves brand hues alone", () => {
    const config: PartialVolouxConfig = {
      preset: "flat",
      palette: { brand: "#2563eb", neutral: "#64748b" },
      color: { canvas: { light: "#fbf5e8", dark: "#1a1409" } },
    };
    for (const tokens of compile(config)) {
      const gray = TonalFillResolver.resolveOn(tokens, tokens.canvas, "standard").subtle;
      assert.ok(Math.abs(hueOf(gray) - hueOf(tokens.canvas)) < 12, `${tokens.scheme}: ${gray}`);
      const tint = TonalFillResolver.resolveOn(tokens, tokens.canvas, "standard", "brand").subtle;
      assert.ok(Math.abs(hueOf(tint) - hueOf("#2563eb")) < 15, `${tokens.scheme}: ${tint}`);
    }
  });

  await it("publishes the fills of the page under every preset", () => {
    for (const preset of validPresets) {
      for (const tokens of compile({ preset })) {
        const vars = TonalFillResolver.buildCssVars(
          tokens,
          tokens.canvas,
          preset === "high-contrast" ? "high" : "standard",
        );
        assert.deepEqual(Object.keys(vars), [
          "--vx-fill-subtle",
          "--vx-fill-medium",
          "--vx-fill-strong",
          "--vx-fill-brand-subtle",
          "--vx-fill-brand-medium",
          "--vx-fill-brand-strong",
        ]);
        for (const [name, fill] of Object.entries(vars)) {
          assert.ok(
            TonalFillResolver.isVisibleOn(fill, tokens.canvas),
            `${preset} ${tokens.scheme}: ${name} ${fill} on ${tokens.canvas}`,
          );
        }
      }
    }
  });

  await it("forgets the fills of a surface that has long changed its color", () => {
    const [light] = compile({ preset: "flat" });
    assert.ok(light !== undefined);
    const fills = TonalFillResolver.resolveOn(light, "#aabbcc", "standard");
    assert.equal(TonalFillResolver.resolveOn(light, "#aabbcc", "standard"), fills);
    // As with a background that is animated for five seconds.
    for (let frame = 0; frame < 300; frame += 1) {
      TonalFillResolver.resolveOn(light, `#${(0x80_80_80 + frame).toString(16)}`, "standard");
    }
    const later = TonalFillResolver.resolveOn(light, "#aabbcc", "standard");
    assert.notEqual(later, fills);
    assert.deepEqual(later, fills);
  });

  await it("refers to the published fills and falls back to the ramp", () => {
    const [light] = compile({ preset: "flat" });
    assert.ok(light !== undefined);
    const { neutral, brand, danger } = light.ramps;
    assert.equal(TonalFillResolver.resolve(light), `var(--vx-fill-subtle, ${neutral.step3})`);
    assert.equal(
      TonalFillResolver.resolve(light, "strong", "brand"),
      `var(--vx-fill-brand-strong, ${brand.step5})`,
    );
    // The other tones have a hue of their own, so their steps show on every neutral surface.
    assert.equal(TonalFillResolver.resolve(light, "medium", "danger"), danger.step4);
  });
});
