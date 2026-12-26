import { presetDefinitions } from "@voloux/ui/config";

import { BaseController } from "../../core/mvc/index.js";
import { ContrastGuardModel } from "../models/contrast_guard_model.js";
import { OklchColorModel } from "../models/oklch_color_model.js";
import { TokenSetModel } from "../models/token_set_model.js";
import { CornerRadiusResolver } from "../utils/corner_radius_resolver.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { CompiledTokenSet } from "../types/compiled_token_set.js";
import type { OklchColor } from "../types/oklch_color.js";
import type { SchemeTokenSet } from "../types/scheme_token_set.js";
import type { SeedColorAdjustment } from "../types/seed_color_adjustment.js";
import type { SemanticTone } from "../types/semantic_tone.js";
import type { SpringCurveResult } from "../types/spring_curve_result.js";
import type { TonalRamp } from "../types/tonal_ramp.js";
import type { TonalRampOptions } from "../types/tonal_ramp_options.js";

export class TokenCompilerController extends BaseController<CompiledTokenSet, TokenSetModel> {
  static readonly #LIGHT_SURFACE_STEPS: ReadonlyArray<readonly [number, number]> = [
    [0.985, 0.08],
    [0.965, 0.14],
    [0.935, 0.24],
    [0.895, 0.36],
    [0.845, 0.48],
    [0.785, 0.62],
    [0.71, 0.76],
    [0.62, 0.9],
  ];

  static readonly #DARK_NEUTRAL_SURFACE_STEPS: ReadonlyArray<readonly [number, number]> = [
    [0.135, 0.12],
    [0.168, 0.18],
    [0.205, 0.28],
    [0.245, 0.4],
    [0.29, 0.52],
    [0.39, 0.64],
    [0.465, 0.78],
    [0.55, 0.9],
  ];

  static readonly #DARK_CHROMATIC_SURFACE_STEPS: ReadonlyArray<readonly [number, number]> = [
    [0.14, 0.12],
    [0.175, 0.18],
    [0.245, 0.28],
    [0.29, 0.4],
    [0.34, 0.52],
    [0.39, 0.64],
    [0.465, 0.78],
    [0.55, 0.9],
  ];

  static readonly #OPTICAL_TYPE_SCALE: ReadonlyArray<{
    readonly refSize: number;
    readonly refLineHeight: number;
    readonly exp: number;
    readonly refTracking: number;
  }> = [
    { refSize: 12, refLineHeight: 16, exp: -2, refTracking: 0.015 },
    { refSize: 14, refLineHeight: 20, exp: -1, refTracking: 0.005 },
    { refSize: 16, refLineHeight: 24, exp: 0, refTracking: -0.008 },
    { refSize: 18, refLineHeight: 26, exp: 1, refTracking: -0.014 },
    { refSize: 22, refLineHeight: 28, exp: 2, refTracking: -0.018 },
    { refSize: 28, refLineHeight: 34, exp: 3, refTracking: -0.024 },
    { refSize: 36, refLineHeight: 42, exp: 4, refTracking: -0.028 },
    { refSize: 48, refLineHeight: 54, exp: 5, refTracking: -0.034 },
  ];

  static readonly #SCHEMES = ["light", "dark"] as const;
  static readonly #SEMANTIC_TONES = [
    "secondary",
    "accent",
    "success",
    "warning",
    "danger",
    "info",
  ] as const;

  constructor(modelOrConfig: TokenSetModel | ResolvedVolouxConfig) {
    super(
      modelOrConfig instanceof TokenSetModel
        ? modelOrConfig
        : new TokenSetModel(TokenCompilerController.compile(modelOrConfig)),
    );
  }

  static compile(config: ResolvedVolouxConfig): CompiledTokenSet {
    const brand = OklchColorModel.parseToOklch(config.palette.brand);
    const parsedNeutral = OklchColorModel.parseToOklch(config.palette.neutral);
    const presetDef = presetDefinitions[config.preset];
    const isDefaultNeutral =
      typeof config.palette.neutral === "string" &&
      config.palette.neutral.trim().toLowerCase() === "#64748b";
    const neutral: OklchColor =
      isDefaultNeutral && presetDef.neutralTint !== undefined
        ? {
            l: parsedNeutral.l,
            c: presetDef.neutralTint.chroma,
            h: presetDef.neutralTint.hue,
            alpha: parsedNeutral.alpha,
          }
        : parsedNeutral;
    const chromaRef = Math.max(0.12, Math.min(0.22, brand.c));

    const seeds: Record<SemanticTone, OklchColor> = {
      neutral,
      brand,
      secondary:
        config.color.semantic.secondary !== undefined
          ? OklchColorModel.parseToOklch(config.color.semantic.secondary)
          : TokenCompilerController.#deriveCompanionSeed(brand, neutral, 45, chromaRef * 0.85),
      accent:
        config.color.semantic.accent !== undefined
          ? OklchColorModel.parseToOklch(config.color.semantic.accent)
          : TokenCompilerController.#deriveCompanionSeed(brand, neutral, 150, chromaRef * 0.95),
      success:
        config.color.semantic.success !== undefined
          ? OklchColorModel.parseToOklch(config.color.semantic.success)
          : { l: 0.52, c: chromaRef * 0.88, h: 150, alpha: 1 },
      warning:
        config.color.semantic.warning !== undefined
          ? OklchColorModel.parseToOklch(config.color.semantic.warning)
          : // Amber light enough for dark ink: white on a mid amber only reaches about 3:1.
            { l: 0.78, c: chromaRef * 0.9, h: 75, alpha: 1 },
      danger:
        config.color.semantic.danger !== undefined
          ? OklchColorModel.parseToOklch(config.color.semantic.danger)
          : { l: 0.56, c: chromaRef * 1.05, h: 25, alpha: 1 },
      info:
        config.color.semantic.info !== undefined
          ? OklchColorModel.parseToOklch(config.color.semantic.info)
          : { l: 0.54, c: chromaRef * 0.9, h: 235, alpha: 1 },
    };

    const densityMult = TokenCompilerController.#getDensityMultiplier(config.geometry.density);
    const unit = config.geometry.spacingUnit;
    const spacingSteps = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 16, 20, 24] as const;
    const spacing: Record<string, number> = {};
    for (const step of spacingSteps) {
      spacing[String(step)] = Math.round(step * unit * densityMult);
    }

    const r = config.geometry.radiusBase;
    const cap = config.geometry.borderRadiusCap;
    // Very round themes keep the corners of cards and dialogs outside of their padding.
    const cardCap = CornerRadiusResolver.fit(cap, spacing["3"] ?? 0);
    const dialogCap = CornerRadiusResolver.fit(cap, spacing["5"] ?? 0);
    const hRatio = config.geometry.controlHeightRatio * densityMult;
    const baseFont = config.typography.baseSize;
    const ratio = config.typography.scaleRatio;
    const lh = config.typography.lineHeightScale;
    const ls = config.typography.letterSpacingOffset;

    return {
      config,
      light: TokenCompilerController.#buildSchemeTokens(config, "light", seeds),
      dark: TokenCompilerController.#buildSchemeTokens(config, "dark", seeds),
      spacing,
      radii: {
        none: 0,
        xs: Math.min(cardCap, Math.round(r * 0.5)),
        sm: Math.min(cardCap, Math.round(r * 0.75)),
        md: Math.min(cardCap, r),
        lg: Math.min(cardCap, Math.round(r * 1.5)),
        xl: Math.min(dialogCap, Math.round(r * 2)),
        full: Math.min(cap, 9999),
      },
      controlHeights: {
        xs: Math.round(28 * hRatio),
        sm: Math.round(34 * hRatio),
        md: Math.round(40 * hRatio),
        lg: Math.round(48 * hRatio),
        xl: Math.round(56 * hRatio),
      },
      typography: TokenCompilerController.#buildOpticalTypographyScale(baseFont, ratio, lh, ls),
    };
  }

  static generateTonalRamp(
    seed: OklchColor,
    scheme: "light" | "dark",
    chromaScale: number,
    contrastMode: "standard" | "high" | "apca-strict",
    isNeutral = false,
    options?: TonalRampOptions,
  ): TonalRamp {
    const neutralMode = isNeutral || seed.c <= 0.045;
    let surfaceCurve = TokenCompilerController.#DARK_CHROMATIC_SURFACE_STEPS;
    if (scheme === "light") {
      surfaceCurve = TokenCompilerController.#LIGHT_SURFACE_STEPS;
    } else if (isNeutral && options?.canvasLightness !== undefined) {
      surfaceCurve = TokenCompilerController.#buildCanvasAnchoredDarkNeutralSteps(
        options.canvasLightness,
      );
    } else if (neutralMode) {
      surfaceCurve = TokenCompilerController.#DARK_NEUTRAL_SURFACE_STEPS;
    }
    const guard = new ContrastGuardModel(contrastMode);
    const scaledChroma = Math.min(0.32, seed.c * chromaScale);
    const neutralSurfaceCap = Math.min(0.012, seed.c * chromaScale * 0.35);

    const hexSteps = surfaceCurve.map(([lightness, chromaMult], index) => {
      const rawC = scaledChroma * chromaMult;
      let c = rawC;
      if (neutralMode) {
        c = index < 6 ? Math.min(neutralSurfaceCap, rawC) : Math.min(0.018, rawC);
      }
      return OklchColorModel.oklchToSrgbHex({ l: lightness, c, h: seed.h, alpha: 1 });
    });

    const step1 = hexSteps[0] ?? "#ffffff";
    const step3 = hexSteps[2] ?? "#f1f5f9";
    const backdrops = options?.surfaces ?? [];
    // A color chosen for one scheme is meant for its page, even where it hardly stands out there.
    const solidBackdrops = options?.explicitForScheme === true ? [] : backdrops.slice(0, 2);

    const preserved =
      options?.preserveExactSeed === true
        ? TokenCompilerController.#resolvePreservedSolidStep(seed, scheme, guard, solidBackdrops)
        : undefined;
    const solid =
      preserved ??
      TokenCompilerController.#resolveAccessibleSolidStep(
        seed,
        scheme,
        scaledChroma,
        guard,
        solidBackdrops,
        isNeutral,
      );

    // Tone text is drawn on the page, on cards, inside recessed fields, and on its own soft fill, so
    // it has to stay readable on all of them and not only on `step1`.
    const softFill =
      scheme === "light"
        ? step3
        : OklchColorModel.compositeOver(
            OklchColorModel.formatWithAlpha(OklchColorModel.parseToOklch(solid.step9), 0.16),
            backdrops[1] ?? step1,
          );
    const inkBackgrounds = [step1, ...backdrops, softFill];
    const step11BaseL = scheme === "light" ? 0.4 : 0.79;
    const step11BaseC = neutralMode
      ? Math.min(0.018, scaledChroma * (scheme === "light" ? 0.88 : 0.78))
      : scaledChroma * (scheme === "light" ? 0.88 : 0.78);
    const solidInk = OklchColorModel.parseToOklch(solid.step9);
    const isSolidStrongInk =
      scheme === "light" ? solidInk.l <= step11BaseL : solidInk.l >= step11BaseL;
    let ink: OklchColor;
    if (options?.preserveExactSeed === true) {
      ink = seed;
    } else if (isSolidStrongInk && !isNeutral) {
      // Black and navy on light pages, or yellow and white on dark ones, are strong enough as text.
      // A lighter or darker variant would turn the brand's links and selected labels gray.
      ink = solidInk;
    } else {
      ink = OklchColorModel.parseToOklch(
        TokenCompilerController.#resolveAccessibleTextStep(
          seed.h,
          step11BaseL,
          step11BaseC,
          step1,
          scheme,
          guard,
        ),
      );
    }
    const step11 = guard.resolveNearestReadable(ink, inkBackgrounds);
    // The hover shade of a tinted part carries the same text as the fill it has at rest.
    const step4 = guard.resolveReadableFill(hexSteps[3] ?? "#e2e8f0", step3, [step11]);

    const step12L = scheme === "light" ? 0.175 : 0.93;
    const step12C = neutralMode
      ? Math.min(0.014, scaledChroma * (scheme === "light" ? 0.55 : 0.25))
      : scaledChroma * (scheme === "light" ? 0.55 : 0.25);
    const step12 = OklchColorModel.oklchToSrgbHex({ l: step12L, c: step12C, h: seed.h, alpha: 1 });

    return {
      step1,
      step2: hexSteps[1] ?? "#f8fafc",
      step3,
      step4,
      step5: hexSteps[4] ?? "#cbd5e1",
      step6: hexSteps[5] ?? "#94a3b8",
      step7: hexSteps[6] ?? "#64748b",
      step8: hexSteps[7] ?? "#475569",
      step9: solid.step9,
      step10: solid.step10,
      step11,
      step12,
      onSolid: solid.onSolid,
    };
  }

  static computeConcentricRadius(
    outerRadius: number,
    padding: number,
    enabled: boolean,
    floor = 0,
  ): number {
    if (!enabled) {
      return outerRadius;
    }
    return Math.min(outerRadius, Math.max(floor, Math.round(outerRadius - padding)));
  }

  static computeSpringCurve(
    spring: { readonly stiffness: number; readonly damping: number; readonly mass: number },
    durationScale = 1,
  ): SpringCurveResult {
    return TokenSetModel.computeSpringCurve(spring, durationScale);
  }

  /**
   * Lists the configured seed colors that `color.preserveBrandSeed` could not keep exact.
   *
   * `preserveBrandSeed` keeps a seed on the solid step only while a readable foreground exists
   * under the active `color.contrast` mode and the fill is visible against the page; otherwise the
   * solid color is shifted until both hold. Colors set for one scheme through `color.brand.light`
   * or `color.brand.dark` are only checked for readability. That shift is silent at runtime, so a
   * brand color can render differently from the configured hex (for example `#FF6363` under
   * `apca-strict`). This reports every such shift so it can be resolved in the config, typically by
   * choosing a less strict `color.contrast` mode. Returns an empty list when `preserveBrandSeed` is
   * off, because seeds are then re-shaped by design.
   */
  static findAdjustedSeedColors(tokens: CompiledTokenSet): readonly SeedColorAdjustment[] {
    const { color, palette } = tokens.config;
    if (!color.preserveBrandSeed) {
      return [];
    }

    const adjustments: SeedColorAdjustment[] = [];
    for (const scheme of TokenCompilerController.#SCHEMES) {
      const requestedByTone = { brand: color.brand[scheme] ?? palette.brand, ...color.semantic };
      for (const tone of ["brand", ...TokenCompilerController.#SEMANTIC_TONES] as const) {
        const requested = requestedByTone[tone];
        if (requested !== undefined) {
          const requestedHex = OklchColorModel.oklchToSrgbHex({
            ...OklchColorModel.parseToOklch(requested),
            alpha: 1,
          });
          const resolved = tokens[scheme].ramps[tone].step9;
          if (requestedHex.toLowerCase() !== resolved.toLowerCase()) {
            adjustments.push({
              scheme,
              tone,
              requested: requestedHex,
              resolved,
              contrast: color.contrast,
            });
          }
        }
      }
    }
    return adjustments;
  }

  static #getDensityMultiplier(density: "compact" | "comfortable" | "spacious"): number {
    switch (density) {
      case "compact": {
        return 0.85;
      }
      case "comfortable": {
        return 1;
      }
      case "spacious": {
        return 1.2;
      }
    }
  }

  static #buildSchemeTokens(
    config: ResolvedVolouxConfig,
    scheme: "light" | "dark",
    seeds: Record<SemanticTone, OklchColor>,
  ): SchemeTokenSet {
    const guard = new ContrastGuardModel(config.color.contrast);

    const customCanvas = scheme === "light" ? config.color.canvas.light : config.color.canvas.dark;
    const canvasLightnessDef = presetDefinitions[config.preset].canvasLightness;
    const lightL = canvasLightnessDef?.light ?? 0.992;
    const darkL = canvasLightnessDef?.dark ?? 0.135;
    const canvasChroma =
      canvasLightnessDef?.warmChroma ??
      (scheme === "light" ? seeds.neutral.c * 0.08 : seeds.neutral.c * 0.12);
    const canvasHue = canvasLightnessDef?.warmHue ?? seeds.neutral.h;
    const defaultCanvas = OklchColorModel.oklchToSrgbHex({
      l: scheme === "light" ? lightL : darkL,
      c: canvasChroma,
      h: canvasHue,
      alpha: 1,
    });
    const customCanvasOklch =
      customCanvas !== undefined ? OklchColorModel.parseToOklch(customCanvas) : undefined;
    const canvas =
      customCanvasOklch !== undefined
        ? OklchColorModel.oklchToSrgbHex(customCanvasOklch)
        : defaultCanvas;

    const customBrandInput =
      scheme === "light" ? config.color.brand.light : config.color.brand.dark;
    const brandSeed =
      customBrandInput !== undefined ? OklchColorModel.parseToOklch(customBrandInput) : seeds.brand;

    const customSurfaceInput =
      scheme === "light" ? config.color.surface.light : config.color.surface.dark;
    const hasCustomSurface = customSurfaceInput !== undefined;
    const customSurfaceRecessedInput =
      scheme === "light" ? config.color.surfaceRecessed.light : config.color.surfaceRecessed.dark;
    const hasCustomSurfaceRecessed = customSurfaceRecessedInput !== undefined;

    const buildNeutralRamp = (surfaces: readonly string[] | undefined): TonalRamp =>
      TokenCompilerController.generateTonalRamp(
        seeds.neutral,
        scheme,
        config.color.chromaScale,
        config.color.contrast,
        true,
        { canvasLightness: customCanvasOklch?.l, surfaces },
      );
    // The default surface fills are steps of the neutral ramp, which do not depend on `surfaces`.
    const neutralFills = buildNeutralRamp(undefined);
    const defaultSurface = scheme === "dark" ? neutralFills.step3 : "#ffffff";
    const surface = hasCustomSurface
      ? OklchColorModel.oklchToSrgbHex(OklchColorModel.parseToOklch(customSurfaceInput))
      : defaultSurface;
    const defaultSurfaceRecessed = scheme === "dark" ? neutralFills.step1 : neutralFills.step2;
    const surfaceRecessed = hasCustomSurfaceRecessed
      ? OklchColorModel.oklchToSrgbHex(OklchColorModel.parseToOklch(customSurfaceRecessedInput))
      : defaultSurfaceRecessed;
    // A translucent fill shows the page behind it, so contrast is measured on the color that is seen.
    const seenSurface = OklchColorModel.compositeOver(surface, canvas);
    const surfaces = [canvas, seenSurface, OklchColorModel.compositeOver(surfaceRecessed, canvas)];

    // An explicitly configured semantic seed is part of the brand's palette, so it follows the same
    // `preserveBrandSeed` contract as the brand color: kept exact when it passes ContrastGuard,
    // instead of being re-shaped by the preset's chroma scale.
    const buildSemanticRamp = (tone: keyof ResolvedVolouxConfig["color"]["semantic"]): TonalRamp =>
      TokenCompilerController.generateTonalRamp(
        seeds[tone],
        scheme,
        config.color.chromaScale,
        config.color.contrast,
        false,
        {
          preserveExactSeed:
            config.color.preserveBrandSeed && config.color.semantic[tone] !== undefined,
          surfaces,
        },
      );

    const ramps: Record<SemanticTone, TonalRamp> = {
      neutral: buildNeutralRamp(surfaces),
      brand: TokenCompilerController.generateTonalRamp(
        brandSeed,
        scheme,
        config.color.chromaScale,
        config.color.contrast,
        false,
        {
          preserveExactSeed: config.color.preserveBrandSeed,
          explicitForScheme: customBrandInput !== undefined,
          surfaces,
        },
      ),
      secondary: buildSemanticRamp("secondary"),
      accent: buildSemanticRamp("accent"),
      success: buildSemanticRamp("success"),
      warning: buildSemanticRamp("warning"),
      danger: buildSemanticRamp("danger"),
      info: buildSemanticRamp("info"),
    };

    const customForegroundInput =
      scheme === "light" ? config.color.foreground.light : config.color.foreground.dark;
    const foreground = guard.resolveNearestReadable(
      OklchColorModel.parseToOklch(
        customForegroundInput ??
          guard.ensureAccessibleForeground(
            canvas,
            OklchColorModel.parseToOklch(ramps.neutral.step12),
            "text",
          ),
      ),
      surfaces,
    );

    const customForegroundMutedInput =
      scheme === "light" ? config.color.foregroundMuted.light : config.color.foregroundMuted.dark;
    const foregroundMuted = guard.resolveNearestReadable(
      OklchColorModel.parseToOklch(
        customForegroundMutedInput ??
          guard.ensureAccessibleForeground(
            canvas,
            OklchColorModel.parseToOklch(ramps.neutral.step11),
            "text",
          ),
      ),
      surfaces,
    );

    const customBorderInput =
      scheme === "light" ? config.color.border.light : config.color.border.dark;
    const customBorderStrongInput =
      scheme === "light" ? config.color.borderStrong.light : config.color.borderStrong.dark;
    const hasCustomBorder = customBorderInput !== undefined;
    const subtleOpacity = config.surface.border.opacity > 0 ? config.surface.border.opacity : 0.14;
    let borderSubtle: string;
    let borderStrong: string;
    if (hasCustomBorder) {
      const parsedBorder = OklchColorModel.parseToOklch(customBorderInput);
      const exactBorderHex = OklchColorModel.oklchToSrgbHex({
        l: parsedBorder.l,
        c: parsedBorder.c,
        h: parsedBorder.h,
        alpha: 1,
      });
      borderSubtle =
        parsedBorder.alpha < 1
          ? OklchColorModel.formatWithAlpha(parsedBorder, parsedBorder.alpha)
          : exactBorderHex;
      borderStrong = exactBorderHex;
    } else {
      borderSubtle = OklchColorModel.formatWithAlpha(
        OklchColorModel.parseToOklch(ramps.neutral.step8),
        Math.max(0, Math.min(1, subtleOpacity)),
      );
      borderStrong = ramps.neutral.step8;
    }
    if (customBorderStrongInput !== undefined) {
      const parsedStrong = OklchColorModel.parseToOklch(customBorderStrongInput);
      const exactStrongHex = OklchColorModel.oklchToSrgbHex({
        l: parsedStrong.l,
        c: parsedStrong.c,
        h: parsedStrong.h,
        alpha: 1,
      });
      borderStrong =
        parsedStrong.alpha < 1
          ? OklchColorModel.formatWithAlpha(parsedStrong, parsedStrong.alpha)
          : exactStrongHex;
    }

    const neutralDarkOklch = OklchColorModel.parseToOklch(ramps.neutral.step12);
    const customScrim = config.color.scrim[scheme];
    let scrim: string;
    if (customScrim !== undefined) {
      const parsedScrim = OklchColorModel.parseToOklch(customScrim);
      scrim = OklchColorModel.formatWithAlpha(parsedScrim, parsedScrim.alpha);
    } else if (config.color.hueTintedNeutrals) {
      scrim = OklchColorModel.formatWithAlpha(
        {
          l: scheme === "light" ? 0.16 : 0.06,
          c: Math.min(0.025, Math.max(0.008, neutralDarkOklch.c)),
          h: neutralDarkOklch.h,
          alpha: 1,
        },
        scheme === "light" ? 0.36 : 0.62,
      );
    } else if (scheme === "light") {
      scrim = "rgba(15, 23, 42, 0.36)";
    } else {
      scrim = "rgba(2, 6, 23, 0.62)";
    }

    // A configured ring color is a deliberate choice, so it stays exact; the contrast audit reports
    // it when it is hard to see.
    const customFocusRing = config.color.focusRing[scheme];
    const focusRing =
      customFocusRing !== undefined
        ? OklchColorModel.oklchToSrgbHex({
            ...OklchColorModel.parseToOklch(customFocusRing),
            alpha: 1,
          })
        : TokenCompilerController.#resolveAccessibleFocusRing(
            ramps.brand.step9,
            canvas,
            seenSurface,
            scheme,
            guard,
          );

    return {
      scheme,
      canvas,
      surface,
      surfaceRecessed,
      hasCustomSurface,
      hasCustomSurfaceRecessed,
      hasCustomBorder,
      foreground,
      foregroundMuted,
      borderSubtle,
      borderStrong,
      focusRing,
      scrim,
      ramps,
    };
  }

  static #buildOpticalTypographyScale(
    baseFont: number,
    ratio: number,
    lh: number,
    ls: number,
  ): CompiledTokenSet["typography"] {
    const baseScale = baseFont / 16;
    const ratioFactor = ratio / 1.2;
    const lhFactor = lh / 1.45;
    const steps: Array<{
      readonly fontSize: number;
      readonly lineHeight: number;
      readonly letterSpacing: number;
    }> = [];

    for (const spec of TokenCompilerController.#OPTICAL_TYPE_SCALE) {
      const scaleFactor = baseScale * ratioFactor ** spec.exp;
      let fontSize = Math.max(10, Math.round(spec.refSize * scaleFactor));
      let lineHeight = Math.max(
        fontSize + 2,
        Math.round((spec.refLineHeight * scaleFactor * lhFactor) / 2) * 2,
      );
      const prev = steps.at(-1);
      if (prev !== undefined) {
        if (fontSize <= prev.fontSize) {
          fontSize = prev.fontSize + 1;
        }
        if (lineHeight <= prev.lineHeight) {
          lineHeight = Math.max(fontSize + 2, prev.lineHeight + 2);
        }
      }
      steps.push({
        fontSize,
        lineHeight,
        letterSpacing: Number((spec.refTracking + ls).toFixed(3)),
      });
    }

    const fallback = { fontSize: 16, lineHeight: 24, letterSpacing: 0 };
    return {
      xs: steps[0] ?? fallback,
      sm: steps[1] ?? fallback,
      md: steps[2] ?? fallback,
      lg: steps[3] ?? fallback,
      xl: steps[4] ?? fallback,
      displaySm: steps[5] ?? fallback,
      displayMd: steps[6] ?? fallback,
      displayLg: steps[7] ?? fallback,
    };
  }

  /**
   * Derives a companion tone from the brand hue. The brand's lightness is clamped to a mid range,
   * because a near-black or near-white brand has no visible hue of its own to rotate: without the
   * clamp every derived tone collapses to the same black or white. An achromatic brand gets neutral
   * companions, since rotating its meaningless hue would introduce an unrelated color.
   */
  static #deriveCompanionSeed(
    brand: OklchColor,
    neutral: OklchColor,
    hueShift: number,
    chroma: number,
  ): OklchColor {
    const h = (brand.h + hueShift) % 360;
    // Yellow-green hues only look clean when light; darker ones turn olive.
    const minLightness = hueShift === 150 && h >= 60 && h <= 110 ? 0.72 : 0.45;
    const l = Math.max(minLightness, Math.min(0.75, brand.l));
    return brand.c < 0.02
      ? { l: hueShift === 150 ? 0.42 : 0.55, c: Math.min(0.03, neutral.c), h: neutral.h, alpha: 1 }
      : { l, c: chroma, h, alpha: 1 };
  }

  static #searchSolidDirection(
    seed: OklchColor,
    scaledChroma: number,
    direction: "darken" | "lighten" | "lift",
    guard: ContrastGuardModel,
    isVisible: (fillHex: string) => boolean,
  ): { readonly step9: string; readonly onSolid: string; readonly score: number } | undefined {
    let l = Math.max(seed.l, 0.12);
    if (direction !== "lift") {
      l = direction === "darken" ? Math.min(seed.l, 0.65) : Math.max(seed.l, 0.52);
    }
    let c = scaledChroma;
    const targetInk = direction === "lighten" ? "#000000" : "#ffffff";

    for (let attempt = 0; attempt <= 36; attempt += 1) {
      const step9 = OklchColorModel.oklchToSrgbHex({ l, c, h: seed.h, alpha: 1 });
      if (guard.passes(targetInk, step9, "text") && isVisible(step9)) {
        const onSolid = guard.selectOnSolidForeground(step9, "text");
        if (guard.passes(onSolid, step9, "text")) {
          const actual = OklchColorModel.parseToOklch(step9);
          const deltaL = Math.abs(actual.l - seed.l);
          const chromaLoss = Math.max(0, scaledChroma - actual.c);
          return { step9, onSolid, score: deltaL + chromaLoss * 0.75 };
        }
      }
      const nextL = direction === "darken" ? Math.max(0.12, l - 0.02) : Math.min(0.95, l + 0.02);
      if (nextL === l) {
        c *= 0.85;
      }
      l = nextL;
    }

    return undefined;
  }

  static #resolveSolidHoverStep(
    step9Hex: string,
    onSolidHex: string,
    guard: ContrastGuardModel,
  ): string {
    const step9Oklch = OklchColorModel.parseToOklch(step9Hex);
    const onSolidOklch = OklchColorModel.parseToOklch(onSolidHex);
    const onSolidIsLight = onSolidOklch.l > 0.5;
    let l = onSolidIsLight
      ? Math.max(0.06, step9Oklch.l - 0.05)
      : Math.min(0.96, step9Oklch.l + 0.05);
    let c = step9Oklch.c;

    for (let attempt = 0; attempt <= 20; attempt += 1) {
      const candidate = OklchColorModel.oklchToSrgbHex({ l, c, h: step9Oklch.h, alpha: 1 });
      if (guard.passes(onSolidHex, candidate, "text")) {
        return candidate;
      }
      const nextL = onSolidIsLight ? Math.max(0.06, l - 0.03) : Math.min(0.96, l + 0.03);
      if (nextL === l) {
        c *= 0.85;
      }
      l = nextL;
    }

    return step9Hex;
  }

  static #resolveAccessibleSolidStep(
    seed: OklchColor,
    scheme: "light" | "dark",
    scaledChroma: number,
    guard: ContrastGuardModel,
    backdrops: readonly string[],
    isNeutral: boolean,
  ): { readonly step9: string; readonly step10: string; readonly onSolid: string } {
    const isVisible = (fillHex: string): boolean => guard.isFillVisible(fillHex, backdrops, scheme);
    const seedIsVisible = isVisible(
      OklchColorModel.oklchToSrgbHex({ l: seed.l, c: scaledChroma, h: seed.h, alpha: 1 }),
    );

    // A black brand on a dark canvas (or a white one on a light canvas) inverts, the way such brands
    // present themselves, rather than turning into a mid gray that looks disabled.
    if (!isNeutral && !seedIsVisible && seed.c <= 0.03) {
      const inverted = TokenCompilerController.#resolvePreservedSolidStep(
        { ...seed, l: scheme === "dark" ? Math.max(0.93, 1 - seed.l) : Math.min(0.2, 1 - seed.l) },
        scheme,
        guard,
        [],
      );
      if (inverted !== undefined) {
        return inverted;
      }
    }

    const directions = seedIsVisible
      ? (["darken", "lighten"] as const)
      : (["darken", "lighten", "lift"] as const);
    let best:
      | { readonly step9: string; readonly onSolid: string; readonly score: number }
      | undefined;
    for (const direction of directions) {
      const candidate = TokenCompilerController.#searchSolidDirection(
        seed,
        scaledChroma,
        direction,
        guard,
        isVisible,
      );
      if (candidate !== undefined && (best === undefined || candidate.score < best.score)) {
        best = candidate;
      }
    }

    if (best !== undefined) {
      return {
        step9: best.step9,
        step10: TokenCompilerController.#resolveSolidHoverStep(best.step9, best.onSolid, guard),
        onSolid: best.onSolid,
      };
    }

    const fallbackStep9 = OklchColorModel.oklchToSrgbHex({
      l: scheme === "light" ? 0.2 : 0.9,
      c: scaledChroma * 0.4,
      h: seed.h,
      alpha: 1,
    });
    const fallbackOnSolid = guard.selectOnSolidForeground(fallbackStep9, "text");
    return {
      step9: fallbackStep9,
      step10: TokenCompilerController.#resolveSolidHoverStep(fallbackStep9, fallbackOnSolid, guard),
      onSolid: fallbackOnSolid,
    };
  }

  static #resolveAccessibleFocusRing(
    brandStep9Hex: string,
    canvasHex: string,
    surfaceHex: string,
    scheme: "light" | "dark",
    guard: ContrastGuardModel,
  ): string {
    const kind: "text" | "ui" = guard.contrastMode === "apca-strict" ? "text" : "ui";
    if (
      guard.passes(brandStep9Hex, canvasHex, kind) &&
      guard.passes(brandStep9Hex, surfaceHex, kind)
    ) {
      return brandStep9Hex;
    }
    const seed = OklchColorModel.parseToOklch(brandStep9Hex);
    let l = seed.l;
    let c = seed.c;
    let firstCanvasPass: string | undefined;

    for (let attempt = 0; attempt <= 36; attempt += 1) {
      const candidate = OklchColorModel.oklchToSrgbHex({ l, c, h: seed.h, alpha: 1 });
      const passesCanvas = guard.passes(candidate, canvasHex, kind);
      if (passesCanvas) {
        firstCanvasPass ??= candidate;
        if (guard.passes(candidate, surfaceHex, kind)) {
          return candidate;
        }
      }
      const nextL = scheme === "light" ? Math.max(0.12, l - 0.025) : Math.min(0.94, l + 0.025);
      if (nextL === l) {
        c *= 0.88;
      }
      l = nextL;
    }

    return firstCanvasPass ?? guard.ensureAccessibleForeground(canvasHex, seed, kind);
  }

  static #resolveAccessibleTextStep(
    hue: number,
    startL: number,
    startC: number,
    backgroundHex: string,
    scheme: "light" | "dark",
    guard: ContrastGuardModel,
  ): string {
    let l = startL;
    let c = startC;
    for (let attempt = 0; attempt <= 24; attempt += 1) {
      const candidate = OklchColorModel.oklchToSrgbHex({ l, c, h: hue, alpha: 1 });
      if (guard.passes(candidate, backgroundHex, "text")) {
        return candidate;
      }
      const nextL = scheme === "light" ? Math.max(0.08, l - 0.025) : Math.min(0.96, l + 0.025);
      if (nextL === l) {
        c *= 0.85;
      }
      l = nextL;
    }
    return guard.ensureAccessibleForeground(
      backgroundHex,
      { l: startL, c: startC, h: hue, alpha: 1 },
      "text",
    );
  }

  static #buildCanvasAnchoredDarkNeutralSteps(
    canvasLightness: number,
  ): ReadonlyArray<readonly [number, number]> {
    const step1 = Math.max(0.02, canvasLightness - 0.025);
    const step2 = Math.min(0.45, canvasLightness + 0.03);
    const step3 = Math.min(0.5, canvasLightness + 0.065);
    const step4 = Math.min(0.56, canvasLightness + 0.105);
    const step5 = Math.min(0.62, canvasLightness + 0.15);
    const step6 = Math.min(0.75, Math.max(0.39, step5 + 0.08));
    const step7 = Math.min(0.84, Math.max(0.465, step5 + 0.15));
    const step8 = Math.min(0.92, Math.max(0.55, step5 + 0.22));
    return [
      [step1, 0.12],
      [step2, 0.18],
      [step3, 0.28],
      [step4, 0.4],
      [step5, 0.52],
      [step6, 0.64],
      [step7, 0.78],
      [step8, 0.9],
    ];
  }

  static #resolvePreservedSolidStep(
    seed: OklchColor,
    scheme: "light" | "dark",
    guard: ContrastGuardModel,
    backdrops: readonly string[],
  ): { readonly step9: string; readonly step10: string; readonly onSolid: string } | undefined {
    const exactHex = OklchColorModel.oklchToSrgbHex({ l: seed.l, c: seed.c, h: seed.h, alpha: 1 });
    const onSolid = guard.selectOnSolidForeground(exactHex, "text");
    if (
      !guard.passes(onSolid, exactHex, "text") ||
      !guard.isFillVisible(exactHex, backdrops, scheme, true)
    ) {
      return undefined;
    }
    return {
      step9: exactHex,
      step10: TokenCompilerController.#resolveSolidHoverStep(exactHex, onSolid, guard),
      onSolid,
    };
  }

  compile(config: ResolvedVolouxConfig): CompiledTokenSet {
    const next = TokenCompilerController.compile(config);
    this.model.setTokens(next);
    return next;
  }

  generateTonalRamp(
    seed: OklchColor,
    scheme: "light" | "dark",
    chromaScale: number,
    contrastMode: "standard" | "high" | "apca-strict",
    isNeutral = false,
    options?: TonalRampOptions,
  ): TonalRamp {
    return TokenCompilerController.generateTonalRamp(
      seed,
      scheme,
      chromaScale,
      contrastMode,
      isNeutral,
      options,
    );
  }

  computeConcentricRadius(
    outerRadius: number,
    padding: number,
    enabled: boolean,
    floor = 0,
  ): number {
    return TokenCompilerController.computeConcentricRadius(outerRadius, padding, enabled, floor);
  }

  computeSpringCurve(
    spring: { readonly stiffness: number; readonly damping: number; readonly mass: number },
    durationScale = 1,
  ): SpringCurveResult {
    return TokenCompilerController.computeSpringCurve(spring, durationScale);
  }

  findAdjustedSeedColors(tokens?: CompiledTokenSet): readonly SeedColorAdjustment[] {
    return TokenCompilerController.findAdjustedSeedColors(tokens ?? this.getState());
  }
}
