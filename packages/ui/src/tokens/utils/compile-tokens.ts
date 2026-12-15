import { presetDefinitions } from "@voloux/ui/config";

import { ContrastGuard } from "../classes/contrast-guard.js";
import { formatColorWithAlpha } from "./format-color-with-alpha.js";
import { generateTonalRamp } from "./generate-tonal-ramp.js";
import { oklchToSrgbHex } from "./oklch-to-srgb-hex.js";
import { parseColorToOklch } from "./parse-color-to-oklch.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { CompiledTokenSet } from "../types/compiled-token-set.js";
import type { OklchColor } from "../types/oklch-color.js";
import type { SchemeTokenSet } from "../types/scheme-token-set.js";
import type { SemanticTone } from "../types/semantic-tone.js";
import type { TonalRamp } from "../types/tonal-ramp.js";

function getDensityMultiplier(density: "compact" | "comfortable" | "spacious"): number {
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

function buildSchemeTokens(
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
  seeds: Record<SemanticTone, OklchColor>,
): SchemeTokenSet {
  const guard = new ContrastGuard(config.color.contrast);
  const ramps: Record<SemanticTone, TonalRamp> = {
    neutral: generateTonalRamp(
      seeds.neutral,
      scheme,
      config.color.chromaScale,
      config.color.contrast,
      true,
    ),
    brand: generateTonalRamp(seeds.brand, scheme, config.color.chromaScale, config.color.contrast),
    secondary: generateTonalRamp(
      seeds.secondary,
      scheme,
      config.color.chromaScale,
      config.color.contrast,
    ),
    accent: generateTonalRamp(
      seeds.accent,
      scheme,
      config.color.chromaScale,
      config.color.contrast,
    ),
    success: generateTonalRamp(
      seeds.success,
      scheme,
      config.color.chromaScale,
      config.color.contrast,
    ),
    warning: generateTonalRamp(
      seeds.warning,
      scheme,
      config.color.chromaScale,
      config.color.contrast,
    ),
    danger: generateTonalRamp(
      seeds.danger,
      scheme,
      config.color.chromaScale,
      config.color.contrast,
    ),
    info: generateTonalRamp(seeds.info, scheme, config.color.chromaScale, config.color.contrast),
  };

  const customCanvas = scheme === "light" ? config.color.canvas.light : config.color.canvas.dark;
  const canvasLightness = presetDefinitions[config.preset].canvasLightness;
  const lightL = canvasLightness?.light ?? 0.992;
  const darkL = canvasLightness?.dark ?? 0.135;
  const canvasChroma =
    canvasLightness?.warmChroma ??
    (scheme === "light" ? seeds.neutral.c * 0.08 : seeds.neutral.c * 0.12);
  const canvasHue = canvasLightness?.warmHue ?? seeds.neutral.h;
  const defaultCanvas = oklchToSrgbHex({
    l: scheme === "light" ? lightL : darkL,
    c: canvasChroma,
    h: canvasHue,
    alpha: 1,
  });
  const canvas =
    customCanvas !== undefined ? oklchToSrgbHex(parseColorToOklch(customCanvas)) : defaultCanvas;
  const foreground = guard.ensureAccessibleForeground(
    canvas,
    parseColorToOklch(ramps.neutral.step12),
    "text",
  );
  const foregroundMuted = guard.ensureAccessibleForeground(
    canvas,
    parseColorToOklch(ramps.neutral.step11),
    "text",
  );
  const subtleOpacity = config.surface.border.opacity > 0 ? config.surface.border.opacity : 0.14;

  return {
    scheme,
    canvas,
    foreground,
    foregroundMuted,
    borderSubtle: formatColorWithAlpha(
      parseColorToOklch(ramps.neutral.step8),
      Math.max(0, Math.min(1, subtleOpacity)),
    ),
    borderStrong: ramps.neutral.step8,
    focusRing: ramps.brand.step9,
    scrim: scheme === "light" ? "rgba(15, 23, 42, 0.36)" : "rgba(2, 6, 23, 0.62)",
    ramps,
  };
}

interface OpticalTypeStepSpec {
  readonly refSize: number;
  readonly refLineHeight: number;
  readonly exp: number;
  readonly refTracking: number;
}

const OPTICAL_TYPE_SCALE: readonly OpticalTypeStepSpec[] = [
  { refSize: 12, refLineHeight: 16, exp: -2, refTracking: 0.015 },
  { refSize: 14, refLineHeight: 20, exp: -1, refTracking: 0.005 },
  { refSize: 16, refLineHeight: 24, exp: 0, refTracking: -0.008 },
  { refSize: 18, refLineHeight: 26, exp: 1, refTracking: -0.014 },
  { refSize: 22, refLineHeight: 28, exp: 2, refTracking: -0.018 },
  { refSize: 28, refLineHeight: 34, exp: 3, refTracking: -0.024 },
  { refSize: 36, refLineHeight: 42, exp: 4, refTracking: -0.028 },
  { refSize: 48, refLineHeight: 54, exp: 5, refTracking: -0.034 },
];

function buildOpticalTypographyScale(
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

  for (const spec of OPTICAL_TYPE_SCALE) {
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
    steps.push({ fontSize, lineHeight, letterSpacing: Number((spec.refTracking + ls).toFixed(3)) });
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

export function compileTokens(config: ResolvedVolouxConfig): CompiledTokenSet {
  const brand = parseColorToOklch(config.palette.brand);
  const parsedNeutral = parseColorToOklch(config.palette.neutral);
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
  const accentHue = (brand.h + 150) % 360;
  const accentLightness = accentHue >= 60 && accentHue <= 110 ? Math.max(0.72, brand.l) : brand.l;

  const seeds: Record<SemanticTone, OklchColor> = {
    neutral,
    brand,
    secondary:
      config.color.semantic.secondary !== undefined
        ? parseColorToOklch(config.color.semantic.secondary)
        : { l: brand.l, c: chromaRef * 0.85, h: (brand.h + 45) % 360, alpha: 1 },
    accent:
      config.color.semantic.accent !== undefined
        ? parseColorToOklch(config.color.semantic.accent)
        : { l: accentLightness, c: chromaRef * 0.95, h: accentHue, alpha: 1 },
    success:
      config.color.semantic.success !== undefined
        ? parseColorToOklch(config.color.semantic.success)
        : { l: 0.52, c: chromaRef * 0.88, h: 150, alpha: 1 },
    warning:
      config.color.semantic.warning !== undefined
        ? parseColorToOklch(config.color.semantic.warning)
        : { l: 0.68, c: chromaRef * 0.9, h: 75, alpha: 1 },
    danger:
      config.color.semantic.danger !== undefined
        ? parseColorToOklch(config.color.semantic.danger)
        : { l: 0.56, c: chromaRef * 1.05, h: 25, alpha: 1 },
    info:
      config.color.semantic.info !== undefined
        ? parseColorToOklch(config.color.semantic.info)
        : { l: 0.54, c: chromaRef * 0.9, h: 235, alpha: 1 },
  };

  const densityMult = getDensityMultiplier(config.geometry.density);
  const unit = config.geometry.spacingUnit;
  const spacingSteps = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 16, 20, 24] as const;
  const spacing: Record<string, number> = {};
  for (const step of spacingSteps) {
    spacing[String(step)] = Math.round(step * unit * densityMult);
  }

  const r = config.geometry.radiusBase;
  const cap = config.geometry.borderRadiusCap;
  const hRatio = config.geometry.controlHeightRatio * densityMult;
  const baseFont = config.typography.baseSize;
  const ratio = config.typography.scaleRatio;
  const lh = config.typography.lineHeightScale;
  const ls = config.typography.letterSpacingOffset;

  return {
    config,
    light: buildSchemeTokens(config, "light", seeds),
    dark: buildSchemeTokens(config, "dark", seeds),
    spacing,
    radii: {
      none: 0,
      xs: Math.min(cap, Math.round(r * 0.5)),
      sm: Math.min(cap, Math.round(r * 0.75)),
      md: Math.min(cap, r),
      lg: Math.min(cap, Math.round(r * 1.5)),
      xl: Math.min(cap, Math.round(r * 2)),
      full: Math.min(cap, r === 0 ? 0 : 9999),
    },
    controlHeights: {
      xs: Math.round(28 * hRatio),
      sm: Math.round(34 * hRatio),
      md: Math.round(40 * hRatio),
      lg: Math.round(48 * hRatio),
      xl: Math.round(56 * hRatio),
    },
    typography: buildOpticalTypographyScale(baseFont, ratio, lh, ls),
  };
}
