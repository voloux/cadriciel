import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController, defaultBreakpoints, validPresets } from "@voloux/ui/config";
import {
  ColorSpaceController,
  ContrastGuardModel,
  TokenCompilerController,
  TonalFillResolver,
} from "@voloux/ui/tokens";

import {
  BackdropColorResolver,
  BreakpointController,
  FocusRingShadowResolver,
  NativeSurfaceStyleNormalizer,
  ScopedCssVarsView,
  SurfaceFrameController,
  SurfaceRecipeController,
  ThemeController,
  ThemeInitScriptView,
} from "../../../dist/surface/index.web.js";

import type { PartialVolouxConfig, VolouxPreset } from "@voloux/ui/config";
import type { OklchColor } from "@voloux/ui/tokens";

function resolveHighContrastTheme(config: object): ReturnType<typeof ThemeController.resolveTheme> {
  return ThemeController.resolveTheme(JSON.stringify(config), null, null, null, true);
}

function resolveGlass(config: PartialVolouxConfig, scheme: "light" | "dark"): OklchColor {
  const tokens = TokenCompilerController.compile(ConfigController.resolve(config));
  const recipe = SurfaceRecipeController.resolve(tokens, {
    scheme,
    tier: "raised",
    emphasis: "glass",
    tone: "neutral",
    state: "rest",
  });
  return ColorSpaceController.parseToOklch(recipe.backgroundColor);
}

function buildTokensForPreset(
  preset: VolouxPreset,
): ReturnType<typeof TokenCompilerController.compile> {
  return TokenCompilerController.compile(
    ConfigController.resolve({
      version: "1.0",
      preset,
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 12 },
    }),
  );
}

const LIGHT_FRAME = {
  fill: "#2563eb",
  backdrop: "#2563eb",
  activeTokens: buildTokensForPreset("elevated").light,
  contrast: "standard",
} as const;

function extractFirstColorLuminance(boxShadow: string): number {
  const match = /rgba?\([^)]+\)|oklch\([^)]+\)|#[0-9a-fA-F]{3,8}/.exec(boxShadow);
  assert.ok(match !== null, `expected color in boxShadow: ${boxShadow}`);
  return ColorSpaceController.parseToOklch(match[0]).l;
}

function resolveNeutralFill(
  preset: VolouxPreset,
  state: "rest" | "hover" | "press",
  backdrop?: string,
): string {
  return SurfaceRecipeController.resolve(buildTokensForPreset(preset), {
    tier: "raised",
    emphasis: "soft",
    tone: "neutral",
    state,
    scheme: "light",
    backdrop,
    distinct: true,
  }).backgroundColor;
}

function lightnessOf(color: string): number {
  return ColorSpaceController.parseToOklch(color).l;
}

function resolveDarkFill(
  preset: VolouxPreset,
  coordinates: Partial<Parameters<typeof SurfaceRecipeController.resolve>[1]>,
): string {
  return SurfaceRecipeController.resolve(buildTokensForPreset(preset), {
    tier: "raised",
    emphasis: "soft",
    tone: "neutral",
    state: "rest",
    scheme: "dark",
    ...coordinates,
  }).backgroundColor;
}

await describe("SurfaceRecipeController", async () => {
  await it("hides what lies below floating and opaque surfaces in dark mode", () => {
    const glass = new Set<VolouxPreset>(["liquid-glass", "frosted-acrylic"]);
    for (const preset of validPresets.filter((name) => !glass.has(name))) {
      for (const tier of ["floating", "overlay"] as const) {
        for (const tone of ["neutral", "brand", "success", "danger"] as const) {
          for (const state of ["rest", "hover", "press"] as const) {
            const fill = resolveDarkFill(preset, { tier, tone, state });
            assert.equal(ColorSpaceController.parseToOklch(fill).alpha, 1, `${preset} ${fill}`);
          }
        }
      }
      const raised = resolveDarkFill(preset, { opaque: true, tone: "brand" });
      assert.equal(ColorSpaceController.parseToOklch(raised).alpha, 1, `${preset} ${raised}`);
    }
    assert.ok(ColorSpaceController.parseToOklch(resolveDarkFill("soft", {})).alpha < 1);
    // The blur behind glass hides the text there.
    const pane = resolveDarkFill("liquid-glass", { emphasis: "glass", opaque: true });
    assert.ok(ColorSpaceController.parseToOklch(pane).alpha < 1);
  });

  await it("derives surfaces from what a translucent surface color looks like on the page", () => {
    const canvas = { light: "#1f3d2b", dark: "#101418" };
    const surface = { light: "rgba(0, 0, 0, 0.12)", dark: "rgba(255, 255, 255, 0.06)" };
    const seen = {
      light: BackdropColorResolver.flatten(surface.light, canvas.light),
      dark: BackdropColorResolver.flatten(surface.dark, canvas.dark),
    };
    for (const preset of ["elevated", "liquid-glass"] as const) {
      const [translucent, opaque] = [surface, seen].map((color) =>
        TokenCompilerController.compile(
          ConfigController.resolve({ preset, color: { canvas, surface: color } }),
        ),
      );
      assert.ok(translucent !== undefined && opaque !== undefined);
      for (const scheme of ["light", "dark"] as const) {
        for (const coordinates of [
          { tier: "floating", emphasis: "soft", state: "rest" },
          { tier: "overlay", emphasis: "soft", state: "rest" },
          { tier: "raised", emphasis: "soft", state: "hover" },
          { tier: "raised", emphasis: "outline", state: "press" },
          { tier: "raised", emphasis: "glass", state: "rest" },
        ] as const) {
          const input = { tone: "neutral", scheme, ...coordinates } as const;
          assert.equal(
            SurfaceRecipeController.resolve(translucent, input).backgroundColor,
            SurfaceRecipeController.resolve(opaque, input).backgroundColor,
            `${preset} ${scheme} ${JSON.stringify(coordinates)}`,
          );
        }
      }
    }
  });

  await it("resolves deterministic 4-layer surface recipes across all 8 presets, schemes, and reduced transparency", () => {
    for (const preset of validPresets) {
      const tokens = buildTokensForPreset(preset);
      for (const scheme of ["light", "dark"] as const) {
        for (const reducedTransparency of [false, true]) {
          const recipe = SurfaceRecipeController.resolve(tokens, {
            tier: "raised",
            emphasis: preset === "liquid-glass" ? "glass" : "soft",
            tone: "brand",
            state: "rest",
            scheme,
            reducedTransparency,
          });
          assert.ok(recipe.backgroundColor.length > 0);
          assert.ok(recipe.foregroundColor.length > 0);
          assert.ok(recipe.borderRadius >= 0);
          assert.ok(recipe.innerRadius >= 0);
          assert.ok(recipe.innerRadius <= recipe.borderRadius);

          if (reducedTransparency) {
            assert.equal(recipe.backdropBlur, 0);
            assert.equal(recipe.backdropSaturation, 1);
            assert.equal(recipe.specularGradient, null);
            assert.equal(recipe.fresnelRimGradient, null);
            assert.equal(recipe.noiseOpacity, 0);
          }
        }
      }
    }
  });

  await it("supports liquid-glass refraction, pointer-reactive specular angle, and reduced-transparency fallback", () => {
    const tokens = buildTokensForPreset("liquid-glass");
    const restGlass = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "glass",
      tone: "brand",
      state: "rest",
      scheme: "dark",
      pointerAngle: 60,
      reducedTransparency: false,
    });
    assert.ok(restGlass.backdropBlur > 0);
    assert.ok(restGlass.backdropSaturation > 1);
    assert.ok(restGlass.specularGradient !== null);
    assert.ok(restGlass.specularGradient.includes("60deg"));
    assert.ok(restGlass.fresnelRimGradient !== null);

    const pressedGlass = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "glass",
      tone: "brand",
      state: "press",
      scheme: "dark",
      pointerAngle: 60,
      reducedTransparency: false,
    });
    assert.ok(pressedGlass.specularGradient !== null);
    assert.ok(pressedGlass.specularGradient.includes("85deg"));

    const opaqueFallback = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "glass",
      tone: "brand",
      state: "rest",
      scheme: "dark",
      reducedTransparency: true,
    });
    assert.equal(opaqueFallback.backdropBlur, 0);
    assert.equal(opaqueFallback.backdropSaturation, 1);
    assert.equal(opaqueFallback.specularGradient, null);
  });

  await it("handles brutalist press shadow indent, neumorphic inset press, and focus ring", () => {
    const brutalTokens = buildTokensForPreset("brutalist");
    const brutalRest = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const brutalPress = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    assert.equal(brutalRest.borderRadius, 0);
    assert.ok(brutalRest.boxShadow.includes("4px 4px 0px"));
    assert.ok(brutalPress.boxShadow.includes("1px 1px 0px"));
    assert.ok(brutalPress.transformTranslateY > 0);

    const neuroTokens = buildTokensForPreset("neumorphic");
    const neuroPress = SurfaceRecipeController.resolve(neuroTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "light",
    });
    assert.ok(neuroPress.boxShadow.includes("inset"));

    const focused = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "focus",
      scheme: "light",
    });
    assert.ok(focused.focusRingShadow !== null);
  });

  await it("emits canvas offset gap for solid focusRing and does not lift recessed surfaces on hover", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    const focused = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "focus",
      scheme: "light",
    });
    assert.ok(focused.focusRingShadow !== null);
    assert.ok(
      focused.focusRingShadow.includes(
        `0 0 0 2px var(--vx-backdrop, ${elevatedTokens.light.canvas})`,
      ),
    );
    assert.ok(focused.focusRingShadow.includes(`0 0 0 4px ${elevatedTokens.light.focusRing}`));

    const recessedHover = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "recessed",
      emphasis: "soft",
      tone: "neutral",
      state: "hover",
      scheme: "light",
    });
    assert.equal(recessedHover.transformTranslateY, 0);
  });

  await it("resolves distinct optical, border, and elevation recipes for all 8 new styles", () => {
    const clayTokens = buildTokensForPreset("claymorphic");
    const clayRest = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const clayPress = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    assert.ok(clayRest.boxShadow.includes("inset 0 2px 4px"));
    assert.ok(clayPress.boxShadow.includes("inset 0px 3px 8px"));
    assert.ok(clayRest.specularGradient !== null);

    const skeuoTokens = buildTokensForPreset("skeuomorphic");
    const skeuoRest = SurfaceRecipeController.resolve(skeuoTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    const skeuoPress = SurfaceRecipeController.resolve(skeuoTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "light",
    });
    assert.equal(skeuoRest.borderStyle, "bevel");
    assert.ok(skeuoRest.fresnelRimGradient?.includes("inset 0 -1px 1px") === true);
    assert.ok(skeuoPress.boxShadow.includes("inset 0px 2px 5px"));

    const neonTokens = buildTokensForPreset("cyber-neon");
    const neonDark = SurfaceRecipeController.resolve(neonTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "hover",
      scheme: "dark",
    });
    assert.equal(neonDark.borderStyle, "neon-edge");
    assert.ok(neonDark.boxShadow.includes("0px 0px"));
    assert.ok(neonDark.fresnelRimGradient?.includes("inset 0 0 8px") === true);

    const bentoTokens = buildTokensForPreset("bento");
    const bentoRecipe = SurfaceRecipeController.resolve(bentoTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(bentoRecipe.borderStyle, "top-highlight");
    assert.ok(bentoRecipe.fresnelRimGradient?.includes("inset 0 1px 0") === true);

    const terminalTokens = buildTokensForPreset("terminal");
    const terminalRecipe = SurfaceRecipeController.resolve(terminalTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(terminalRecipe.specularGradient?.includes("repeating-linear-gradient") === true);

    const acrylicTokens = buildTokensForPreset("frosted-acrylic");
    const acrylicRecipe = SurfaceRecipeController.resolve(acrylicTokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.ok(acrylicRecipe.backdropBlur > 0);
    assert.ok(acrylicRecipe.noiseOpacity >= 0.02);
  });

  await it("emits dark shadows in dark mode for layered-shadow and clay-puff presets", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    const elevatedDark = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(extractFirstColorLuminance(elevatedDark.boxShadow) < 0.2);
    assert.ok(elevatedDark.elevationShadowOpacity >= 0.35);

    const clayTokens = buildTokensForPreset("claymorphic");
    const clayDarkNeutral = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    const clayDarkBrand = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(extractFirstColorLuminance(clayDarkNeutral.boxShadow) < 0.2);
    assert.ok(extractFirstColorLuminance(clayDarkBrand.boxShadow) < 0.25);
  });

  await it("preserves high contrast on tier=inverted across hover, press, and outline", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    for (const state of ["rest", "hover", "press"] as const) {
      for (const emphasis of ["soft", "outline"] as const) {
        const recipe = SurfaceRecipeController.resolve(elevatedTokens, {
          tier: "inverted",
          emphasis,
          tone: "neutral",
          state,
          scheme: "light",
        });
        const bgL = ColorSpaceController.parseToOklch(recipe.backgroundColor).l;
        const fgL = ColorSpaceController.parseToOklch(recipe.foregroundColor).l;
        assert.ok(bgL < 0.35, `expected dark inverted bg for ${emphasis}/${state}, got l=${bgL}`);
        assert.ok(fgL > 0.9, `expected light inverted fg for ${emphasis}/${state}, got l=${fgL}`);
      }
    }
  });

  await it("preserves preset identity on emphasis=outline for cyber-neon, brutalist, and liquid-glass", () => {
    const neonTokens = buildTokensForPreset("cyber-neon");
    const neonOutline = SurfaceRecipeController.resolve(neonTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(neonOutline.borderStyle, "neon-edge");

    const brutalTokens = buildTokensForPreset("brutalist");
    const brutalOutline = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    assert.equal(brutalOutline.borderColor, brutalTokens.light.foreground);
    assert.ok(brutalOutline.borderWidth >= 2);

    const glassTokens = buildTokensForPreset("liquid-glass");
    const glassOutline = SurfaceRecipeController.resolve(glassTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
      reducedTransparency: false,
    });
    assert.ok(glassOutline.backdropBlur > 0);
  });

  await it("carves inset cavities on tier=recessed for neumorphic, claymorphic, and skeuomorphic", () => {
    for (const preset of ["neumorphic", "claymorphic", "skeuomorphic"] as const) {
      const tokens = buildTokensForPreset(preset);
      const recessed = SurfaceRecipeController.resolve(tokens, {
        tier: "recessed",
        emphasis: "soft",
        tone: "neutral",
        state: "rest",
        scheme: "light",
      });
      assert.ok(recessed.boxShadow.includes("inset"), `expected inset cavity for ${preset}`);
    }
  });

  await it("supports orthogonal invalid+focused state and distinct double focus ring", () => {
    const outlinedTokens = buildTokensForPreset("outlined");
    const solidTokens = buildTokensForPreset("elevated");

    const invalidFocused = SurfaceRecipeController.resolve(solidTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "hover",
      focused: true,
      invalid: true,
      scheme: "light",
    });
    assert.equal(invalidFocused.borderColor, solidTokens.light.ramps.danger.step9);
    assert.ok(invalidFocused.focusRingShadow !== null);

    const doubleRing = SurfaceRecipeController.resolve(outlinedTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      focused: true,
      scheme: "light",
    });
    const solidRing = SurfaceRecipeController.resolve(solidTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      focused: true,
      scheme: "light",
    });
    assert.ok(doubleRing.focusRingShadow !== null);
    assert.ok(solidRing.focusRingShadow !== null);
    assert.notEqual(doubleRing.focusRingShadow, solidRing.focusRingShadow);
    assert.ok(doubleRing.focusRingShadow.includes(outlinedTokens.light.foreground));
  });

  await it("separates neutral and chromatic soft surfaces in dark and light modes with clean rims", () => {
    const elevatedTokens = buildTokensForPreset("elevated");

    const darkNeutralRest = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    const darkNeutralHover = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "hover",
      scheme: "dark",
    });
    const darkNeutralPress = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "dark",
    });
    assert.equal(darkNeutralRest.backgroundColor, "rgba(255, 255, 255, 0.08)");
    assert.equal(darkNeutralHover.backgroundColor, "rgba(255, 255, 255, 0.13)");
    assert.equal(darkNeutralPress.backgroundColor, "rgba(255, 255, 255, 0.18)");
    assert.equal(darkNeutralRest.borderColor, "rgba(255, 255, 255, 0.09)");

    const darkBrandSoft = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(darkBrandSoft.foregroundColor, elevatedTokens.dark.ramps.brand.step11);
    assert.ok(darkBrandSoft.backgroundColor.includes("0.16"));
    assert.ok(darkBrandSoft.borderColor.includes("0.28"));

    const lightNeutralRest = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.notEqual(lightNeutralRest.backgroundColor, "#ffffff");
  });

  await it("moves a neutral soft control away from a card of the same color", () => {
    const card = resolveNeutralFill("flat", "rest");
    const [rest, hover, press] = (["rest", "hover", "press"] as const).map((state) =>
      lightnessOf(resolveNeutralFill("flat", state, card)),
    );
    assert.ok(rest !== undefined && hover !== undefined && press !== undefined);
    assert.ok(lightnessOf(card) - rest > 0.04);
    assert.ok(rest > hover && hover > press);

    // Next to a color it already differs from, and where a border or shadow draws its shape, the
    // control keeps the fill it has everywhere else.
    assert.equal(resolveNeutralFill("flat", "rest", "#ffffff"), card);
    for (const preset of ["elevated", "outlined", "brutalist"] as const) {
      const fill = resolveNeutralFill(preset, "rest");
      assert.equal(resolveNeutralFill(preset, "rest", fill), fill, preset);
    }
  });

  await it("shows where a field is on the page and on a card under every preset", () => {
    const guard = new ContrastGuardModel("standard");
    for (const preset of validPresets) {
      const tokens = buildTokensForPreset(preset);
      const { input, card } = tokens.config.defaults;
      for (const scheme of ["light", "dark"] as const) {
        const { canvas } = tokens[scheme];
        const cardFill = SurfaceRecipeController.resolve(tokens, {
          tier: "raised",
          emphasis: card.emphasis,
          tone: "neutral",
          state: "rest",
          scheme,
        }).backgroundColor;
        for (const backdrop of [canvas, BackdropColorResolver.flatten(cardFill, canvas)]) {
          const field = SurfaceRecipeController.resolve(tokens, {
            tier: "recessed",
            emphasis: input.emphasis,
            tone: "neutral",
            state: "rest",
            scheme,
            backdrop,
          });
          const fill = BackdropColorResolver.flatten(field.backgroundColor, backdrop);
          const edge =
            field.borderWidth > 0
              ? guard.computeWcagRatio(
                  BackdropColorResolver.flatten(field.borderColor, fill),
                  backdrop,
                )
              : 1;
          assert.ok(
            TonalFillResolver.isVisibleOn(fill, backdrop) || edge >= 1.15,
            `${preset} ${scheme}: ${fill} on ${backdrop}, edge ${edge.toFixed(2)}`,
          );
        }
      }
    }
  });

  await it("keeps the border color a brand sets for its fields", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({ preset: "elevated", color: { border: { light: "#f1f1f4" } } }),
    );
    const field = SurfaceRecipeController.resolve(tokens, {
      tier: "recessed",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.equal(field.borderColor, "#f1f1f4");
  });

  await it("highlights a plain button on the card it is placed on", () => {
    for (const preset of validPresets) {
      const tokens = buildTokensForPreset(preset);
      for (const scheme of ["light", "dark"] as const) {
        const backdrop = tokens[scheme].ramps.neutral.step3;
        for (const tone of ["neutral", "brand"] as const) {
          const [rest, hover, press] = (["rest", "hover", "press"] as const).map(
            (state) =>
              SurfaceRecipeController.resolve(tokens, {
                tier: "base",
                emphasis: "ghost",
                tone,
                state,
                scheme,
                backdrop,
              }).backgroundColor,
          );
          const label = `${preset} ${scheme} ${tone}`;
          assert.ok(rest !== undefined && hover !== undefined && press !== undefined);
          assert.equal(rest, "transparent", label);
          assert.ok(TonalFillResolver.isVisibleOn(hover, backdrop), `${label}: ${hover}`);
          assert.notEqual(press, hover, label);
        }
      }
    }
  });

  await it("keeps a toned badge readable on a selected card of the same tone", () => {
    const guard = new ContrastGuardModel("standard");
    for (const preset of validPresets) {
      const tokens = buildTokensForPreset(preset);
      for (const scheme of ["light", "dark"] as const) {
        for (const tone of ["brand", "success", "warning", "danger", "info"] as const) {
          let backdrop = tokens[scheme].canvas;
          for (const state of ["selected", "rest"] as const) {
            const recipe = SurfaceRecipeController.resolve(tokens, {
              tier: "raised",
              emphasis: "soft",
              tone,
              state,
              scheme,
              backdrop,
            });
            backdrop = BackdropColorResolver.flatten(recipe.backgroundColor, backdrop);
            assert.ok(
              guard.passes(recipe.foregroundColor, backdrop, "text"),
              `${preset} ${scheme} ${tone} ${state}: ${recipe.foregroundColor} on ${backdrop}`,
            );
          }
        }
      }
    }
  });

  await it("tints paper surfaces like the page instead of with a fixed beige", () => {
    for (const preset of ["elevated", "soft", "editorial"] as const) {
      const tokens = buildTokensForPreset(preset);
      const page = ColorSpaceController.parseToOklch(tokens.light.canvas);
      const panel = ColorSpaceController.parseToOklch(
        SurfaceRecipeController.resolve(tokens, {
          tier: "floating",
          emphasis: "soft",
          tone: "neutral",
          state: "rest",
          scheme: "light",
        }).backgroundColor,
      );
      const turn = Math.abs(panel.h - page.h);
      assert.ok(Math.min(turn, 360 - turn) < 12, `${preset}: ${panel.h} next to ${page.h}`);
      assert.ok(panel.l > page.l && panel.l < 1, preset);
    }
  });

  await it("enforces concentric innerRadius floor on rounded presets while keeping brutalist at 0", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    const rounded = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
      radius: 10,
      padding: 16,
    });
    assert.equal(rounded.innerRadius, 4);

    const brutalTokens = buildTokensForPreset("brutalist");
    const brutal = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
      padding: 16,
    });
    assert.equal(brutal.borderRadius, 0);
    assert.equal(brutal.innerRadius, 0);
  });

  await it("honors neutral glass translucency.opacity, custom surface/border, borderless dark cards, bottom-lip, and shadowTint", () => {
    const appleGlassTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "liquid-glass",
        palette: { brand: "#007AFF", neutral: "#8E8E93" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 14 },
        surface: { translucency: { opacity: 0.52, blur: 24, tintStrength: 0 } },
      }),
    );
    const appleGlass = SurfaceRecipeController.resolve(appleGlassTokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.equal(appleGlass.backgroundColor, "rgba(255, 255, 255, 0.52)");

    const raycastTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "frosted-acrylic",
        palette: { brand: "#FF6363", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { surface: { dark: "#1C1C1E" } },
        surface: { translucency: { opacity: 0.72, blur: 20, tintStrength: 0.2 } },
      }),
    );
    const raycastGlass = SurfaceRecipeController.resolve(raycastTokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(raycastGlass.backgroundColor.endsWith(", 0.72)"));

    const spotifyTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "elevated",
        palette: { brand: "#1DB954", neutral: "#727272" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        color: {
          canvas: { dark: "#121212" },
          surface: { dark: "#181818" },
          surfaceRecessed: { dark: "#0A0A0A" },
          preserveBrandSeed: true,
        },
        surface: { border: { width: 0 } },
      }),
    );
    const spotifyCardRest = SurfaceRecipeController.resolve(spotifyTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    const spotifyCardHover = SurfaceRecipeController.resolve(spotifyTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "hover",
      scheme: "dark",
    });
    const spotifyRecessed = SurfaceRecipeController.resolve(spotifyTokens, {
      tier: "recessed",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(spotifyCardRest.backgroundColor, "#181818");
    assert.ok(
      ColorSpaceController.parseToOklch(spotifyCardHover.backgroundColor).l >
        ColorSpaceController.parseToOklch(spotifyCardRest.backgroundColor).l,
    );
    assert.equal(spotifyRecessed.backgroundColor, "#0a0a0a");
    assert.equal(spotifyCardRest.borderWidth, 0);
    assert.equal(spotifyCardRest.borderStyle, "none");
    assert.equal(spotifyCardRest.borderColor, "transparent");

    const duolingoTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#58CC02", neutral: "#777777" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 14 },
        color: { border: { light: "#E5E5E5" }, preserveBrandSeed: true },
        surface: {
          border: { width: 2, style: "solid", opacity: 1 },
          elevation: { model: "bottom-lip", intensity: 1, offsetScale: 1 },
        },
      }),
    );
    const duoBtnRest = SurfaceRecipeController.resolve(duolingoTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const duoBtnPress = SurfaceRecipeController.resolve(duolingoTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    const duoCardRest = SurfaceRecipeController.resolve(duolingoTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.ok(duoBtnRest.boxShadow.startsWith("0 4px 0px 0px #"));
    assert.ok(
      extractFirstColorLuminance(duoBtnRest.boxShadow) <
        ColorSpaceController.parseToOklch(duolingoTokens.light.ramps.brand.step9).l,
    );
    assert.ok(duoBtnPress.boxShadow.startsWith("0 0px 0px 0px #"));
    assert.equal(duoBtnPress.transformTranslateY, 4);
    assert.equal(duoCardRest.borderColor, "#e5e5e5");
    assert.equal(duoCardRest.boxShadow, "0 4px 0px 0px #e5e5e5");

    const stripeTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "elevated",
        palette: { brand: "#635BFF", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        surface: {
          border: { colorMode: "tone" },
          elevation: { model: "layered-shadow", intensity: 1, shadowTint: "brand" },
        },
      }),
    );
    const stripeCard = SurfaceRecipeController.resolve(stripeTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    assert.equal(stripeCard.borderColor, stripeTokens.light.ramps.brand.step9);
    assert.equal(stripeCard.boxShadow.includes("rgba(15, 23, 42,"), false);

    const hardBrandTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "brutalist",
        palette: { brand: "#FF385C", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 0 },
        surface: { elevation: { model: "hard-offset", shadowTint: "brand" } },
      }),
    );
    const hardBrand = SurfaceRecipeController.resolve(hardBrandTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.ok(hardBrand.boxShadow.includes(hardBrandTokens.light.ramps.brand.step9));
  });

  await it("preserves brand step9 on solid selected state while using step10 on solid hover and press", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#58CC02", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { preserveBrandSeed: true },
      }),
    );

    for (const scheme of ["light", "dark"] as const) {
      const ramp = tokens[scheme].ramps.brand;
      const restRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "rest",
        scheme,
      });
      const selectedStateRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "selected",
        scheme,
      });
      const selectedFlagRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "rest",
        selected: true,
        scheme,
      });
      const hoverRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "hover",
        scheme,
      });
      const selectedHoverRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "hover",
        selected: true,
        scheme,
      });
      const pressRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "press",
        scheme,
      });

      assert.equal(restRecipe.backgroundColor, ramp.step9);
      assert.equal(selectedStateRecipe.backgroundColor, ramp.step9);
      assert.equal(selectedFlagRecipe.backgroundColor, ramp.step9);
      assert.equal(hoverRecipe.backgroundColor, ramp.step10);
      assert.equal(selectedHoverRecipe.backgroundColor, ramp.step10);
      assert.equal(pressRecipe.backgroundColor, ramp.step10);
      assert.notEqual(ramp.step9, ramp.step10);
    }
  });

  await it("honors a configured border width under every preset in both schemes", () => {
    for (const preset of validPresets) {
      const tokens = TokenCompilerController.compile(
        ConfigController.resolve({ preset, surface: { border: { width: 3 } } }),
      );
      for (const scheme of ["light", "dark"] as const) {
        for (const emphasis of ["soft", "outline"] as const) {
          const recipe = SurfaceRecipeController.resolve(tokens, {
            tier: "raised",
            emphasis,
            tone: "neutral",
            state: "rest",
            scheme,
          });
          assert.equal(recipe.borderWidth, 3, `${preset} ${scheme} ${emphasis}`);
          assert.notEqual(recipe.borderStyle, "hairline");
        }
      }
    }
  });

  await it("emits borderStyle none for border.width 0 and preserves folded Fresnel rim alphas", () => {
    const borderlessTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        surface: { border: { width: 0 } },
      }),
    );
    const borderlessRecipe = SurfaceRecipeController.resolve(borderlessTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.equal(borderlessRecipe.borderWidth, 0);
    assert.equal(borderlessRecipe.borderStyle, "none");
    assert.equal(borderlessRecipe.borderColor, "transparent");

    const presetsToCheck: ReadonlyArray<{
      readonly preset: "claymorphic" | "skeuomorphic" | "cyber-neon";
      readonly scheme: "light" | "dark";
      readonly expectedSubstrings: readonly string[];
    }> = [
      {
        preset: "claymorphic",
        scheme: "light",
        expectedSubstrings: ["rgba(255, 255, 255, 0.093)"],
      },
      { preset: "claymorphic", scheme: "dark", expectedSubstrings: ["rgba(255, 255, 255, 0.072)"] },
      {
        preset: "skeuomorphic",
        scheme: "light",
        expectedSubstrings: ["rgba(255, 255, 255, 0.055)"],
      },
      {
        preset: "skeuomorphic",
        scheme: "dark",
        expectedSubstrings: ["rgba(255, 255, 255, 0.043)"],
      },
      {
        preset: "cyber-neon",
        scheme: "light",
        expectedSubstrings: ["rgba(255, 255, 255, 0.116)", "rgba(255, 255, 255, 0.068)"],
      },
      {
        preset: "cyber-neon",
        scheme: "dark",
        expectedSubstrings: ["rgba(255, 255, 255, 0.09)", "rgba(255, 255, 255, 0.052)"],
      },
    ];

    for (const check of presetsToCheck) {
      const tokens = TokenCompilerController.compile(
        ConfigController.resolve({
          version: "1.0",
          preset: check.preset,
          palette: { brand: "#2563EB", neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 8 },
        }),
      );
      const recipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "soft",
        tone: "neutral",
        state: "rest",
        scheme: check.scheme,
      });
      const rim = recipe.fresnelRimGradient;
      assert.ok(rim !== null);
      for (const expected of check.expectedSubstrings) {
        assert.ok(rim.includes(expected));
      }
    }
  });

  await it("resolves hover-lift elevation and borderless chromatic surfaces when border opacity is 0", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "outlined",
        palette: { brand: "#6190AA", neutral: "#857569" },
        typography: { fontFamily: { sans: ["Instrument Sans", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: {
          canvas: { light: "#FBF7F4", dark: "#201D1E" },
          surface: { light: "#FFFFFF", dark: "#2E292A" },
          foreground: { light: "#302728", dark: "#FBF7F4" },
          border: { light: "#DED2C8", dark: "#403A3B" },
          borderStrong: { light: "#C7B8AC", dark: "#5B5254" },
        },
        surface: {
          border: { width: 1, style: "solid", opacity: 0, colorMode: "subtle" },
          elevation: {
            model: "hover-lift",
            intensity: 1,
            offsetScale: 1,
            shadowTint: "foreground",
          },
        },
        interaction: {
          press: { scale: 0.96, opacity: 1, effect: "tint" },
          hover: { lift: 1, glow: 0, magnetism: 0 },
        },
      }),
    );

    const raisedRest = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const raisedHover = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "hover",
      scheme: "light",
    });
    const raisedPress = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    const floatingRest = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    const recessedHover = SurfaceRecipeController.resolve(tokens, {
      tier: "recessed",
      emphasis: "outline",
      tone: "neutral",
      state: "hover",
      scheme: "light",
    });
    const darkSoftBrand = SurfaceRecipeController.resolve(tokens, {
      tier: "base",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });

    assert.equal(raisedRest.boxShadow, "none");
    assert.equal(raisedRest.borderWidth, 0);
    assert.equal(raisedRest.borderStyle, "none");
    assert.ok(raisedHover.boxShadow.startsWith("0 6px 16px -2px rgba("));
    assert.equal(raisedPress.boxShadow, "none");
    assert.equal(raisedPress.transformTranslateY, 1);
    assert.ok(floatingRest.boxShadow.startsWith("0 6px 16px -2px rgba("));
    assert.equal(floatingRest.borderWidth, 1);
    assert.equal(floatingRest.borderColor, "#ded2c8");
    assert.equal(recessedHover.boxShadow, "none");
    assert.equal(darkSoftBrand.borderWidth, 0);
    assert.equal(darkSoftBrand.borderStyle, "none");
  });
});

await describe("FocusRingShadowResolver", async () => {
  await it("draws offsets on either side of the edge without zero-width or missing layers", () => {
    const { light } = buildTokensForPreset("elevated");
    const resolve = (
      width: number,
      offset: number,
      style: "solid" | "glow" | "double" = "solid",
    ): string =>
      FocusRingShadowResolver.resolve({ width, offset, style, visibility: "keyboard-only" }, light);
    const ring = light.focusRing;
    const gap = `var(--vx-backdrop, ${light.canvas})`;

    assert.equal(resolve(2, 0), `0 0 0 2px ${ring}`);
    assert.equal(resolve(2, 3), `0 0 0 3px ${gap}, 0 0 0 5px ${ring}`);
    assert.equal(resolve(3, -1), `inset 0 0 0 1px ${ring}, 0 0 0 2px ${ring}`);
    assert.equal(resolve(2, -2), `inset 0 0 0 2px ${ring}`);
    assert.equal(resolve(2, -8), `inset 0 0 0 2px ${ring}`);

    assert.ok(resolve(2, 1, "glow").includes("0 0 8px 3px rgba("));
    assert.ok(resolve(1, 0, "double").endsWith(`0 0 0 4px ${light.foreground}`));
  });
});

await describe("ThemeController", async () => {
  await it("elevates contrast to high when respectSystemContrast is true and prefersContrastMore matches", () => {
    const standardElevated = ThemeController.resolveTheme(
      JSON.stringify({ preset: "elevated", color: { respectSystemContrast: true } }),
      null,
      null,
      null,
      true,
    );
    assert.equal(standardElevated.config.color.contrast, "high");

    const notMatching = ThemeController.resolveTheme(
      JSON.stringify({ preset: "elevated", color: { respectSystemContrast: true } }),
      null,
      null,
      null,
      false,
    );
    assert.equal(notMatching.config.color.contrast, "standard");

    const optOut = ThemeController.resolveTheme(
      JSON.stringify({ preset: "elevated", color: { respectSystemContrast: false } }),
      null,
      null,
      null,
      true,
    );
    assert.equal(optOut.config.color.contrast, "standard");

    const explicitStrict = ThemeController.resolveTheme(
      JSON.stringify({
        preset: "elevated",
        color: { contrast: "apca-strict", respectSystemContrast: true },
      }),
      null,
      null,
      null,
      true,
    );
    assert.equal(explicitStrict.config.color.contrast, "apca-strict");
  });

  await it("strengthens rings and borders for system contrast and leaves an already upgraded parent alone", () => {
    const thin = resolveHighContrastTheme({
      preset: "elevated",
      interaction: { focusRing: { width: 1 } },
    });
    assert.equal(thin.config.interaction.focusRing.width, 3);
    assert.equal(thin.tokens.light.borderSubtle, thin.tokens.light.borderStrong);
    assert.equal(thin.tokens.dark.borderSubtle, thin.tokens.dark.borderStrong);

    const wide = resolveHighContrastTheme({
      preset: "elevated",
      interaction: { focusRing: { width: 6 } },
    });
    assert.equal(wide.config.interaction.focusRing.width, 6);

    const optedOut = resolveHighContrastTheme({
      preset: "elevated",
      color: { respectSystemContrast: false },
      interaction: { focusRing: { width: 1 } },
    });
    assert.equal(optedOut.config.interaction.focusRing.width, 1);
    assert.notEqual(optedOut.tokens.light.borderSubtle, optedOut.tokens.light.borderStrong);

    const nested = ThemeController.resolveTheme(
      null,
      thin.sourceConfig,
      thin.config,
      thin.tokens,
      true,
    );
    assert.equal(nested.tokens, thin.tokens);
  });

  await it("elevates inherited parent config when inputKey is null and prefersContrastMore matches", () => {
    const parent = ThemeController.resolveTheme(
      JSON.stringify({ preset: "elevated", color: { respectSystemContrast: true } }),
      null,
      null,
      null,
      false,
    );
    assert.equal(parent.config.color.contrast, "standard");

    const inheritedElevated = ThemeController.resolveTheme(
      null,
      parent.sourceConfig,
      parent.config,
      parent.tokens,
      true,
    );
    assert.equal(inheritedElevated.config.color.contrast, "high");
    assert.notEqual(inheritedElevated.tokens, parent.tokens);

    const inheritedReused = ThemeController.resolveTheme(
      null,
      parent.sourceConfig,
      parent.config,
      parent.tokens,
      false,
    );
    assert.equal(inheritedReused.tokens, parent.tokens);
  });

  await it("sanitizes invalid keys during parseProviderConfig while preserving valid overrides", () => {
    const originalError = console.error;
    const originalWarn = console.warn;
    console.error = (): void => undefined;
    console.warn = (): void => undefined;

    try {
      const sanitized = ThemeController.parseProviderConfig(
        JSON.stringify({ preset: "flat", palette: { brand: "not-a-color" }, unknownFlag: true }),
      );
      assert.ok(sanitized !== undefined);
      assert.equal(sanitized.preset, "flat");
      assert.equal(Object.hasOwn(sanitized, "unknownFlag"), false);
      assert.equal(sanitized.palette?.brand, undefined);

      const nonRecord = ThemeController.parseProviderConfig(JSON.stringify([1, 2, 3]));
      assert.equal(nonRecord, undefined);
    } finally {
      console.error = originalError;
      console.warn = originalWarn;
    }
  });

  await it("exposes deterministic server snapshot defaults", () => {
    assert.equal(ThemeController.getSystemSchemeServerSnapshot(), "light");
    assert.equal(ThemeController.getReducedTransparencyServerSnapshot(), false);
    assert.equal(ThemeController.getPrefersContrastServerSnapshot(), false);
    assert.equal(ThemeController.getAmbientDirectionServerSnapshot(), "ltr");
  });
});

await describe("BreakpointController", async () => {
  await it("resolves breakpoint names, comparisons, and updates model state", () => {
    const controller = new BreakpointController();
    const baseState = controller.resolve(320, defaultBreakpoints);
    assert.equal(baseState.current, "base");
    assert.equal(baseState.isAbove("base"), true);
    assert.equal(baseState.isAbove("sm"), false);
    assert.equal(baseState.isBelow("sm"), true);

    const lgState = controller.resolve(1100, defaultBreakpoints);
    assert.equal(lgState.current, "lg");
    assert.equal(lgState.isAbove("md"), true);
    assert.equal(lgState.isBelow("xl"), true);
    assert.equal(controller.getState().current, "lg");

    const xxlState = BreakpointController.resolve(1600, defaultBreakpoints);
    assert.equal(xxlState.current, "xxl");
    assert.equal(xxlState.isAbove("xxl"), true);
    assert.equal(xxlState.isBelow("xxl"), false);
    assert.equal(BreakpointController.getServerWidthSnapshot(), 0);
  });
});

await describe("ScopedCssVarsView", async () => {
  await it("emits token CSS variables, density factor, glass transparency vars, dark smoothing, and component overrides", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "liquid-glass",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 12 },
        geometryScale: { density: "compact" },
        defaults: { tokens: { buttonBg: "#111111", cardRadius: "18px", inputRadius: "0.5rem" } },
      }),
    );

    const darkVars = ScopedCssVarsView.render({
      tokens,
      activeTokens: tokens.dark,
      scheme: "dark",
      reducedTransparency: false,
    });
    assert.equal(Reflect.get(darkVars, "--vx-density-factor"), "0.85");
    assert.equal(Reflect.get(darkVars, "--vx-comp-button-bg"), "#111111");
    assert.equal(Reflect.get(darkVars, "--vx-comp-card-radius"), "18px");
    assert.equal(Reflect.get(darkVars, "--vx-comp-input-radius"), "8px");
    assert.notEqual(Reflect.get(darkVars, "--vx-glass-blur"), "0px");
    assert.equal(darkVars.colorScheme, "dark");
    assert.equal(darkVars.WebkitFontSmoothing, "antialiased");

    const reducedVars = ScopedCssVarsView.render(tokens, tokens.light, "light", true);
    assert.equal(Reflect.get(reducedVars, "--vx-glass-blur"), "0px");
    assert.equal(Reflect.get(reducedVars, "--vx-glass-opacity"), "1");
    assert.equal(Reflect.get(reducedVars, "--vx-glass-saturation"), "1");
    assert.equal(reducedVars.WebkitFontSmoothing, undefined);
  });
});

await describe("ThemeInitScriptView", async () => {
  await it("renders FOUC-prevention script with default and custom options", () => {
    const defaultScript = ThemeInitScriptView.render();
    assert.ok(defaultScript.includes('var k="voloux-scheme"'));
    assert.ok(defaultScript.includes('d="system"'));
    assert.ok(defaultScript.includes('a="data-vx-scheme"'));
    assert.ok(defaultScript.includes("prefers-color-scheme: dark"));

    const customScript = ThemeInitScriptView.render({
      storageKey: "app-theme",
      defaultScheme: "dark",
      attribute: "data-theme",
    });
    assert.ok(customScript.includes('var k="app-theme"'));
    assert.ok(customScript.includes('d="dark"'));
    assert.ok(customScript.includes('a="data-theme"'));
  });
});

await describe("NativeSurfaceStyleNormalizer", async () => {
  await it("strips web-only and text keys while mapping logical properties for React Native Views", () => {
    const normalized = NativeSurfaceStyleNormalizer.normalize({
      flex: 1,
      display: "inline-block",
      position: "sticky",
      cursor: "pointer",
      boxShadow: "0 2px 8px var(--shadow)",
      backdropFilter: "blur(12px)",
      animationDuration: "200ms",
      gridTemplateColumns: "1fr 1fr",
      borderTopStyle: "dashed",
      borderStyle: "solid",
      color: "#000000",
      fontSize: 16,
      transform: "translateY(4px)",
      width: "100vw",
      height: "calc(100% - 16px)",
      backgroundColor: "currentColor",
      paddingInline: 12,
      marginBlockStart: 8,
      insetInlineStart: 4,
      top: 0,
      borderStartStartRadius: 6,
      opacity: 0.9,
      undefinedKey: undefined,
    });

    assert.equal(normalized.flex, 1);
    assert.equal(normalized.borderStyle, "solid");
    assert.equal(normalized.paddingHorizontal, 12);
    assert.equal(normalized.marginTop, 8);
    assert.equal(normalized.borderTopStartRadius, 6);
    assert.equal(normalized.opacity, 0.9);
    assert.equal(normalized.position, "relative", "a sticky surface scrolls with its content");
    assert.deepEqual(normalized.transform, [{ translateY: 4 }]);

    for (const stripped of [
      "display",
      "start",
      "top",
      "cursor",
      "boxShadow",
      "backdropFilter",
      "animationDuration",
      "gridTemplateColumns",
      "borderTopStyle",
      "color",
      "fontSize",
      "width",
      "height",
      "backgroundColor",
      "undefinedKey",
    ]) {
      assert.equal(
        Object.hasOwn(normalized, stripped),
        false,
        `expected ${stripped} to be stripped`,
      );
    }
  });

  await it("lets the style of a native frame read the fills that the frame publishes itself", () => {
    const around = { "--vx-fill-subtle": "#111111", "--app-line": "1px" };
    const own = SurfaceFrameController.resolveNativeVariables(around, LIGHT_FRAME);
    assert.equal(own["--app-line"], "1px");
    assert.equal(own[BackdropColorResolver.CSS_VAR], "#2563eb");
    assert.notEqual(own["--vx-fill-subtle"], "#111111");
    for (const fill of [undefined, "transparent"]) {
      const unfilled = { ...LIGHT_FRAME, fill };
      assert.equal(SurfaceFrameController.resolveNativeVariables(around, unfilled), around);
    }
  });

  await it("makes glass from the brand's own surface color in both schemes", () => {
    for (const preset of ["elevated", "liquid-glass", "frosted-acrylic"] as const) {
      const gray = resolveGlass({ preset, palette: { neutral: "#737373" } }, "dark");
      assert.ok(gray.c < 0.003, `${preset}: a gray brand gets gray glass`);

      const surface = { light: "#fdf6e3", dark: "#2b1d14" };
      for (const scheme of ["light", "dark"] as const) {
        const glass = resolveGlass({ preset, color: { surface } }, scheme);
        const expected = ColorSpaceController.parseToOklch(surface[scheme]);
        assert.ok(Math.abs(glass.h - expected.h) < 8, `${preset}: ${scheme} glass keeps the hue`);
        assert.ok(Math.abs(glass.l - expected.l) < 0.05, `${preset}: ${scheme} glass lightness`);
        assert.ok(glass.alpha < 1, `${preset}: ${scheme} glass stays translucent`);
      }
    }
  });
});
