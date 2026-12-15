import { ContrastGuard } from "../classes/contrast-guard.js";
import { formatColorWithAlpha } from "./format-color-with-alpha.js";
import { generateTonalRamp } from "./generate-tonal-ramp.js";
import { oklchToSrgbHex } from "./oklch-to-srgb-hex.js";
import { parseColorToOklch } from "./parse-color-to-oklch.js";

import type { ResolvedVolouxConfig } from "@voloux/config";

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
  const defaultCanvas =
    scheme === "light"
      ? oklchToSrgbHex({ l: 0.992, c: seeds.neutral.c * 0.08, h: seeds.neutral.h, alpha: 1 })
      : oklchToSrgbHex({ l: 0.135, c: seeds.neutral.c * 0.12, h: seeds.neutral.h, alpha: 1 });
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
    "ui",
  );

  return {
    scheme,
    canvas,
    foreground,
    foregroundMuted,
    borderSubtle: formatColorWithAlpha(
      parseColorToOklch(ramps.neutral.step8),
      Math.max(0, Math.min(1, config.surface.border.opacity)),
    ),
    borderStrong: ramps.neutral.step8,
    focusRing: ramps.brand.step9,
    scrim: scheme === "light" ? "rgba(15, 23, 42, 0.36)" : "rgba(2, 6, 23, 0.62)",
    ramps,
  };
}

export function compileTokens(config: ResolvedVolouxConfig): CompiledTokenSet {
  const brand = parseColorToOklch(config.palette.brand);
  const neutral = parseColorToOklch(config.palette.neutral);
  const chromaRef = Math.max(0.12, Math.min(0.22, brand.c));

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
        : { l: brand.l, c: chromaRef * 0.95, h: (brand.h + 180) % 360, alpha: 1 },
    success:
      config.color.semantic.success !== undefined
        ? parseColorToOklch(config.color.semantic.success)
        : { l: 0.58, c: chromaRef * 0.88, h: 150, alpha: 1 },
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
        : { l: 0.6, c: chromaRef * 0.9, h: 235, alpha: 1 },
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

  const makeTypeStep = (
    exp: number,
    tightTracking: number,
  ): { readonly fontSize: number; readonly lineHeight: number; readonly letterSpacing: number } => {
    const fontSize = Math.round(baseFont * ratio ** exp * 100) / 100;
    const lineHeight =
      Math.round(fontSize * (exp >= 2 ? Math.max(1.15, lh - 0.25) : lh) * 100) / 100;
    return { fontSize, lineHeight, letterSpacing: Number((tightTracking + ls).toFixed(3)) };
  };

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
      full: 9999,
    },
    controlHeights: {
      xs: Math.round(28 * hRatio),
      sm: Math.round(34 * hRatio),
      md: Math.round(40 * hRatio),
      lg: Math.round(48 * hRatio),
      xl: Math.round(56 * hRatio),
    },
    typography: {
      xs: makeTypeStep(-2, 0.01),
      sm: makeTypeStep(-1, 0.005),
      md: makeTypeStep(0, 0),
      lg: makeTypeStep(1, -0.01),
      xl: makeTypeStep(2, -0.015),
      displaySm: makeTypeStep(3, -0.02),
      displayMd: makeTypeStep(4, -0.025),
      displayLg: makeTypeStep(5, -0.03),
    },
  };
}
