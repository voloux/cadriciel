import {
  computeConcentricRadius,
  formatColorWithAlpha,
  oklchToSrgbHex,
  parseColorToOklch,
} from "@voloux/ui/tokens";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet, SchemeTokenSet, TonalRamp } from "@voloux/ui/tokens";

import type { SurfaceCoordinates } from "../types/surface-coordinates.js";
import type { SurfaceRecipe } from "../types/surface-recipe.js";
import type { SurfaceTier } from "../types/surface-tier.js";

const STRUCTURAL_BORDER_STYLES: ReadonlySet<SurfaceRecipe["borderStyle"]> = new Set([
  "bevel",
  "top-highlight",
  "gradient-rim",
  "inner-glow",
  "neon-edge",
]);

function getTierElevationMultiplier(tier: SurfaceTier): number {
  switch (tier) {
    case "canvas":
    case "recessed": {
      return 0;
    }
    case "base": {
      return 0.4;
    }
    case "raised": {
      return 1;
    }
    case "floating": {
      return 1.65;
    }
    case "overlay": {
      return 2.25;
    }
    case "inverted": {
      return 1.1;
    }
  }
}

function resolveLightAngle(config: ResolvedVolouxConfig, coords: SurfaceCoordinates): number {
  const configured = config.surface.refraction.lightAngle;
  const baseAngle = typeof configured === "number" ? configured : (coords.pointerAngle ?? 135);
  const shifted =
    coords.state === "press" && config.interaction.press.effect === "specular-shift"
      ? baseAngle + 25
      : baseAngle;
  return ((shifted % 360) + 360) % 360;
}

function resolveTierBaseColor(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  tier: SurfaceTier,
  _ramp: TonalRamp,
): { readonly bg: string; readonly fg: string } {
  const neutral = schemeTokens.ramps.neutral;
  const isDark = schemeTokens.scheme === "dark";
  const darkModel = config.color.darkModel;
  const { material } = config.surface;

  if (tier === "canvas") {
    return { bg: schemeTokens.canvas, fg: schemeTokens.foreground };
  }
  if (tier === "inverted") {
    return { bg: neutral.step12, fg: neutral.step1 };
  }
  if (tier === "recessed") {
    if (schemeTokens.hasCustomSurfaceRecessed) {
      return { bg: schemeTokens.surfaceRecessed, fg: schemeTokens.foreground };
    }
    return { bg: isDark ? neutral.step1 : neutral.step2, fg: schemeTokens.foreground };
  }
  if (
    schemeTokens.hasCustomSurface &&
    (tier === "raised" || tier === "floating" || tier === "overlay")
  ) {
    if (tier === "raised") {
      return { bg: schemeTokens.surface, fg: schemeTokens.foreground };
    }
    const surfaceOklch = parseColorToOklch(schemeTokens.surface);
    const lift = tier === "overlay" ? 0.04 : 0.02;
    const nextL = isDark
      ? Math.min(0.95, surfaceOklch.l + lift)
      : Math.min(1, surfaceOklch.l + lift * 0.5);
    return {
      bg: oklchToSrgbHex({ l: nextL, c: surfaceOklch.c, h: surfaceOklch.h, alpha: 1 }),
      fg: schemeTokens.foreground,
    };
  }
  // Dual-shadow neumorphism only reads as extruded when the surface shares the canvas color.
  if (
    config.surface.elevation.model === "neumorphic-dual" &&
    (tier === "base" || tier === "raised")
  ) {
    return { bg: schemeTokens.canvas, fg: schemeTokens.foreground };
  }
  if ((material === "clay" || material === "metallic") && tier === "raised") {
    const neutralOklch = parseColorToOklch(neutral.step6);
    const targetL = isDark ? 0.23 : 0.955;
    return {
      bg: formatColorWithAlpha(
        { l: targetL, c: neutralOklch.c * 0.5, h: neutralOklch.h, alpha: 1 },
        1,
      ),
      fg: schemeTokens.foreground,
    };
  }
  if (isDark) {
    if (darkModel === "tonal-lift") {
      if (tier === "overlay") {
        return { bg: neutral.step5, fg: schemeTokens.foreground };
      }
      if (tier === "floating") {
        return { bg: neutral.step4, fg: schemeTokens.foreground };
      }
      if (tier === "raised") {
        return { bg: neutral.step3, fg: schemeTokens.foreground };
      }
      return { bg: neutral.step2, fg: schemeTokens.foreground };
    }
    if (darkModel === "hairline") {
      if (tier === "overlay") {
        return { bg: neutral.step4, fg: schemeTokens.foreground };
      }
      if (tier === "floating") {
        return { bg: neutral.step3, fg: schemeTokens.foreground };
      }
      return { bg: neutral.step2, fg: schemeTokens.foreground };
    }
    if (darkModel === "shadow") {
      return { bg: neutral.step2, fg: schemeTokens.foreground };
    }
    // glass-luminance dark model
    if (tier === "overlay" || tier === "floating") {
      return { bg: neutral.step4, fg: schemeTokens.foreground };
    }
    return { bg: neutral.step3, fg: schemeTokens.foreground };
  }
  if (tier === "raised" || tier === "floating" || tier === "overlay") {
    if (material === "paper" && tier === "raised") {
      return {
        bg: formatColorWithAlpha({ l: 0.985, c: 0.005, h: 78, alpha: 1 }, 1),
        fg: schemeTokens.foreground,
      };
    }
    return { bg: "#ffffff", fg: schemeTokens.foreground };
  }
  return { bg: neutral.step1, fg: schemeTokens.foreground };
}

function applyPaperTone(bg: string, isDark: boolean): string {
  if (isDark || bg === "transparent") {
    return bg;
  }
  const oklch = parseColorToOklch(bg);
  if (oklch.l < 0.7) {
    return bg;
  }
  const clampedL = Math.min(oklch.l, 0.985);
  return formatColorWithAlpha(
    { l: clampedL, c: Math.max(oklch.c, 0.006), h: 78, alpha: oklch.alpha },
    oklch.alpha,
  );
}

function hasExplicitCustomSurface(schemeTokens: SchemeTokenSet, tier: SurfaceTier): boolean {
  if (tier === "recessed") {
    return schemeTokens.hasCustomSurfaceRecessed;
  }
  if (tier === "raised" || tier === "floating" || tier === "overlay") {
    return schemeTokens.hasCustomSurface;
  }
  return false;
}

function stepCustomSurfaceBg(
  baseBg: string,
  isDark: boolean,
  isEffectivePress: boolean,
  isHoverOrSelected: boolean,
): string {
  if (!isEffectivePress && !isHoverOrSelected) {
    return baseBg;
  }
  const oklch = parseColorToOklch(baseBg);
  const delta = isEffectivePress ? 0.06 : 0.03;
  const nextL = isDark ? Math.min(0.95, oklch.l + delta) : Math.max(0.05, oklch.l - delta);
  return oklchToSrgbHex({ l: nextL, c: oklch.c, h: oklch.h, alpha: 1 });
}

function stepInvertedSurfaceBg(
  baseBg: string,
  isDark: boolean,
  isEffectivePress: boolean,
  isHoverOrSelected: boolean,
): string {
  if (!isEffectivePress && !isHoverOrSelected) {
    return baseBg;
  }
  const oklch = parseColorToOklch(baseBg);
  const delta = isEffectivePress ? 0.08 : 0.045;
  const nextL = isDark ? Math.max(0.75, oklch.l - delta) : Math.min(0.32, oklch.l + delta);
  return formatColorWithAlpha({ l: nextL, c: oklch.c, h: oklch.h, alpha: oklch.alpha }, 1);
}

function resolveLayer1Colors(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
  isReducedTransparency: boolean,
): {
  readonly backgroundColor: string;
  readonly foregroundColor: string;
  readonly isGlassActive: boolean;
} {
  const ramp = schemeTokens.ramps[coords.tone];
  const neutral = schemeTokens.ramps.neutral;
  const isDark = schemeTokens.scheme === "dark";
  const { material } = config.surface;
  const allowPressTint = config.interaction.press.effect !== "none";
  const isEffectivePress = coords.state === "press" && allowPressTint;
  const isSelected = coords.selected === true || coords.state === "selected";
  const isHoverOrSelected = coords.state === "hover" || isSelected;
  const isGlassEmphasis = coords.emphasis === "glass";
  const isGlassMaterial = material === "liquid-glass" || material === "frosted";
  const isGlassActive =
    !isReducedTransparency &&
    coords.tier !== "canvas" &&
    coords.emphasis !== "ghost" &&
    (isGlassEmphasis || (isGlassMaterial && coords.emphasis !== "solid"));

  if (coords.emphasis === "solid") {
    if (coords.state === "hover" || isEffectivePress) {
      return { backgroundColor: ramp.step10, foregroundColor: ramp.onSolid, isGlassActive: false };
    }
    return { backgroundColor: ramp.step9, foregroundColor: ramp.onSolid, isGlassActive: false };
  }

  if (coords.emphasis === "ghost") {
    if (isEffectivePress) {
      return { backgroundColor: ramp.step4, foregroundColor: ramp.step11, isGlassActive: false };
    }
    if (isHoverOrSelected) {
      return { backgroundColor: ramp.step3, foregroundColor: ramp.step11, isGlassActive: false };
    }
    return {
      backgroundColor: "transparent",
      foregroundColor: coords.tone === "neutral" ? schemeTokens.foreground : ramp.step11,
      isGlassActive: false,
    };
  }

  if (coords.emphasis === "outline") {
    if (isGlassActive) {
      const isInverted = coords.tier === "inverted";
      let baseColor: string;
      let fgColor: string;
      if (isInverted) {
        baseColor = neutral.step12;
        fgColor = neutral.step1;
      } else if (coords.tone === "neutral") {
        baseColor = resolveTierBaseColor(schemeTokens, config, coords.tier, neutral).bg;
        fgColor = schemeTokens.foreground;
      } else {
        baseColor = ramp.step3;
        fgColor = ramp.step11;
      }
      const oklch = parseColorToOklch(baseColor);
      const effectiveOpacity =
        config.surface.translucency.opacity >= 0.98 ? 0.72 : config.surface.translucency.opacity;
      let stateDelta = 0;
      if (isEffectivePress) {
        stateDelta = 0.14;
      } else if (isHoverOrSelected) {
        stateDelta = 0.08;
      }
      const targetAlpha = Math.min(0.92, effectiveOpacity * 0.72 + stateDelta);
      const darkBoost =
        !isInverted && isDark && config.color.darkModel === "glass-luminance" ? 0.06 : 0;
      const tintedOklch = {
        l: Math.min(0.98, oklch.l + darkBoost),
        c: oklch.c * (1 + config.surface.translucency.tintStrength),
        h: oklch.h,
        alpha: targetAlpha,
      };
      return {
        backgroundColor: formatColorWithAlpha(tintedOklch, targetAlpha),
        foregroundColor: fgColor,
        isGlassActive: true,
      };
    }

    if (coords.tier === "inverted") {
      return {
        backgroundColor: stepInvertedSurfaceBg(
          neutral.step12,
          isDark,
          isEffectivePress,
          isHoverOrSelected,
        ),
        foregroundColor: neutral.step1,
        isGlassActive: false,
      };
    }

    const base = resolveTierBaseColor(schemeTokens, config, coords.tier, neutral);
    if (coords.tone === "neutral" && hasExplicitCustomSurface(schemeTokens, coords.tier)) {
      return {
        backgroundColor: stepCustomSurfaceBg(base.bg, isDark, isEffectivePress, isHoverOrSelected),
        foregroundColor: base.fg,
        isGlassActive: false,
      };
    }
    if (isEffectivePress) {
      const pressBg =
        coords.tone === "neutral" && material === "paper"
          ? applyPaperTone(neutral.step4, isDark)
          : ramp.step4;
      return { backgroundColor: pressBg, foregroundColor: ramp.step11, isGlassActive: false };
    }
    if (isHoverOrSelected) {
      const hoverBg =
        coords.tone === "neutral" && material === "paper"
          ? applyPaperTone(neutral.step3, isDark)
          : ramp.step3;
      return { backgroundColor: hoverBg, foregroundColor: ramp.step11, isGlassActive: false };
    }
    const bg = material === "paper" ? applyPaperTone(base.bg, isDark) : base.bg;
    return {
      backgroundColor: bg,
      foregroundColor: coords.tone === "neutral" ? base.fg : ramp.step11,
      isGlassActive: false,
    };
  }

  if (isGlassActive) {
    const isInverted = coords.tier === "inverted";
    if (isInverted) {
      const invertedOklch = parseColorToOklch(neutral.step12);
      let stateDelta = 0;
      if (isEffectivePress) {
        stateDelta = 0.12;
      } else if (isHoverOrSelected) {
        stateDelta = 0.06;
      }
      const targetAlpha = Math.min(0.95, 0.72 + stateDelta);
      return {
        backgroundColor: formatColorWithAlpha(invertedOklch, targetAlpha),
        foregroundColor: neutral.step1,
        isGlassActive: true,
      };
    }

    if (coords.tone === "neutral") {
      const isFrosted = material === "frosted";
      const configuredOpacity = config.surface.translucency.opacity;
      let fallbackAlpha = 0.42;
      if (isFrosted) {
        fallbackAlpha = isDark ? 0.56 : 0.64;
      }
      const baseAlpha = configuredOpacity >= 0.98 ? fallbackAlpha : configuredOpacity;
      let stateDelta = 0;
      if (isEffectivePress) {
        stateDelta = isDark ? 0.12 : 0.14;
      } else if (isHoverOrSelected) {
        stateDelta = isDark ? 0.06 : 0.08;
      }
      const alpha = Number(Math.min(0.92, baseAlpha + stateDelta).toFixed(3));
      const { tintStrength } = config.surface.translucency;
      let bg: string;
      if (tintStrength > 0) {
        const tintSource = schemeTokens.hasCustomSurface
          ? schemeTokens.surface
          : schemeTokens.canvas;
        let baseGlassHex = "#ffffff";
        if (isDark) {
          baseGlassHex = isFrosted ? "#181c24" : "#121620";
        }
        const baseOklch = parseColorToOklch(baseGlassHex);
        const sourceOklch = parseColorToOklch(tintSource);
        const blend = Math.min(0.5, tintStrength);
        bg = formatColorWithAlpha(
          {
            l: baseOklch.l + (sourceOklch.l - baseOklch.l) * blend,
            c: baseOklch.c + (sourceOklch.c - baseOklch.c) * blend,
            h: sourceOklch.c > 0.001 ? sourceOklch.h : baseOklch.h,
            alpha,
          },
          alpha,
        );
      } else if (isDark) {
        bg = isFrosted ? `rgba(24, 28, 36, ${alpha})` : `rgba(18, 22, 32, ${alpha})`;
      } else {
        bg = `rgba(255, 255, 255, ${alpha})`;
      }
      return { backgroundColor: bg, foregroundColor: schemeTokens.foreground, isGlassActive: true };
    }

    let stateDelta = 0;
    if (isEffectivePress) {
      stateDelta = 0.12;
    } else if (isSelected) {
      stateDelta = 0.08;
    } else if (coords.state === "hover") {
      stateDelta = 0.06;
    }
    const baseAlpha = isDark ? 0.22 : 0.14;
    const targetAlpha = Math.min(0.85, baseAlpha + stateDelta);
    const tintedOklch = parseColorToOklch(ramp.step9);
    return {
      backgroundColor: formatColorWithAlpha(tintedOklch, targetAlpha),
      foregroundColor: isDark ? ramp.step11 : ramp.step12,
      isGlassActive: true,
    };
  }

  // Soft emphasis or reduced-transparency interactive fallback for glass
  if (coords.tier === "inverted" && coords.tone === "neutral") {
    return {
      backgroundColor: stepInvertedSurfaceBg(
        neutral.step12,
        isDark,
        isEffectivePress,
        isHoverOrSelected,
      ),
      foregroundColor: neutral.step1,
      isGlassActive: false,
    };
  }

  if (coords.tone === "neutral") {
    const base = resolveTierBaseColor(schemeTokens, config, coords.tier, neutral);
    if (hasExplicitCustomSurface(schemeTokens, coords.tier)) {
      return {
        backgroundColor: stepCustomSurfaceBg(base.bg, isDark, isEffectivePress, isHoverOrSelected),
        foregroundColor: base.fg,
        isGlassActive: false,
      };
    }
    const isPhysicalGround =
      config.surface.elevation.model === "neumorphic-dual" ||
      ((material === "clay" || material === "metallic") && coords.tier === "raised");
    // Flat printed paper: a paper material with no elevation keeps raised surfaces on the page.
    const isEditorialPaper =
      material === "paper" &&
      config.surface.elevation.model === "none" &&
      coords.tier === "raised" &&
      !isDark;

    if (coords.tier === "raised" && !isPhysicalGround && !isEditorialPaper) {
      if (isDark) {
        let darkAlpha = 0.08;
        if (isEffectivePress) {
          darkAlpha = 0.18;
        } else if (isHoverOrSelected) {
          darkAlpha = 0.13;
        }
        return {
          backgroundColor: `rgba(255, 255, 255, ${darkAlpha})`,
          foregroundColor: base.fg,
          isGlassActive: false,
        };
      }
      let lightBg = neutral.step3;
      if (isEffectivePress) {
        lightBg = neutral.step5;
      } else if (isHoverOrSelected) {
        lightBg = neutral.step4;
      }
      const bg = material === "paper" ? applyPaperTone(lightBg, false) : lightBg;
      return { backgroundColor: bg, foregroundColor: base.fg, isGlassActive: false };
    }

    if (isEffectivePress) {
      const bg = material === "paper" ? applyPaperTone(neutral.step5, isDark) : neutral.step5;
      return { backgroundColor: bg, foregroundColor: base.fg, isGlassActive: false };
    }
    if (isHoverOrSelected) {
      const bg = material === "paper" ? applyPaperTone(neutral.step4, isDark) : neutral.step4;
      return { backgroundColor: bg, foregroundColor: base.fg, isGlassActive: false };
    }
    const bg = material === "paper" ? applyPaperTone(base.bg, isDark) : base.bg;
    return { backgroundColor: bg, foregroundColor: base.fg, isGlassActive: false };
  }

  if (isDark) {
    let darkAlpha = 0.16;
    if (isEffectivePress) {
      darkAlpha = 0.3;
    } else if (isHoverOrSelected) {
      darkAlpha = 0.24;
    }
    return {
      backgroundColor: formatColorWithAlpha(parseColorToOklch(ramp.step9), darkAlpha),
      foregroundColor: ramp.step11,
      isGlassActive: false,
    };
  }

  if (isEffectivePress) {
    return { backgroundColor: ramp.step5, foregroundColor: ramp.step12, isGlassActive: false };
  }
  if (isHoverOrSelected) {
    return { backgroundColor: ramp.step4, foregroundColor: ramp.step12, isGlassActive: false };
  }
  return { backgroundColor: ramp.step3, foregroundColor: ramp.step12, isGlassActive: false };
}

function resolveBorder(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
): {
  readonly borderColor: string;
  readonly borderWidth: number;
  readonly borderStyle: SurfaceRecipe["borderStyle"];
} {
  const ramp = schemeTokens.ramps[coords.tone];
  const dangerRamp = schemeTokens.ramps.danger;
  const configured = config.surface.border;
  const isInvalid = coords.invalid === true || coords.state === "invalid";
  const isSelected = coords.selected === true || coords.state === "selected";
  const isActiveEdge = coords.state === "hover" || coords.state === "press" || isSelected;
  const isExplicitBorderless = configured.width === 0;

  if (isInvalid) {
    return {
      borderColor: dangerRamp.step9,
      borderWidth: Math.max(1.5, configured.width),
      borderStyle: "solid",
    };
  }

  if (coords.emphasis === "ghost") {
    if (isSelected) {
      return { borderColor: ramp.step8, borderWidth: 1, borderStyle: "solid" };
    }
    return { borderColor: "transparent", borderWidth: 0, borderStyle: "none" };
  }

  if (coords.tier === "canvas" && coords.emphasis !== "outline") {
    return { borderColor: "transparent", borderWidth: 0, borderStyle: "none" };
  }

  if (
    configured.colorMode === "foreground" &&
    (!isExplicitBorderless || coords.emphasis === "outline")
  ) {
    return {
      borderColor: schemeTokens.foreground,
      borderWidth: Math.max(1, configured.width),
      borderStyle: "solid",
    };
  }

  if (configured.style === "neon-edge") {
    const neonRamp = coords.tone === "neutral" ? schemeTokens.ramps.brand : ramp;
    return {
      borderColor: isActiveEdge ? neonRamp.step10 : neonRamp.step9,
      borderWidth: Math.max(1.5, configured.width),
      borderStyle: "neon-edge",
    };
  }

  if (coords.emphasis === "outline") {
    const width = Math.max(1, configured.width);
    let color: string;
    if (configured.colorMode === "tone") {
      color = isActiveEdge ? ramp.step10 : ramp.step9;
    } else if (coords.tone === "neutral" && schemeTokens.hasCustomBorder) {
      color = isActiveEdge ? schemeTokens.borderStrong : schemeTokens.borderSubtle;
    } else if (configured.colorMode === "strong" && coords.tone === "neutral") {
      color = schemeTokens.borderStrong;
    } else {
      color = isActiveEdge ? ramp.step9 : ramp.step8;
    }
    const style = STRUCTURAL_BORDER_STYLES.has(configured.style) ? configured.style : "solid";
    return { borderColor: color, borderWidth: width, borderStyle: style };
  }

  const isDark = schemeTokens.scheme === "dark";
  const { material } = config.surface;
  const isGlassSurface =
    coords.reducedTransparency !== true &&
    (coords.emphasis === "glass" ||
      ((material === "liquid-glass" || material === "frosted") && coords.emphasis !== "solid"));

  if (isGlassSurface) {
    let glassBorderColor: string;
    if (coords.tone === "neutral" && schemeTokens.hasCustomBorder) {
      glassBorderColor = isActiveEdge ? schemeTokens.borderStrong : schemeTokens.borderSubtle;
    } else {
      glassBorderColor = isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.52)";
    }
    return {
      borderColor: glassBorderColor,
      borderWidth: Math.max(1, configured.width),
      borderStyle: configured.style,
    };
  }

  if (isExplicitBorderless) {
    return { borderColor: "transparent", borderWidth: 0, borderStyle: "none" };
  }

  const effectiveWidth =
    configured.style === "hairline" ? Math.min(1, configured.width) : configured.width;

  if (coords.tone === "neutral" && schemeTokens.hasCustomBorder) {
    return {
      borderColor: isActiveEdge ? schemeTokens.borderStrong : schemeTokens.borderSubtle,
      borderWidth: effectiveWidth,
      borderStyle: configured.style,
    };
  }

  if (configured.colorMode === "tone") {
    return { borderColor: ramp.step9, borderWidth: effectiveWidth, borderStyle: configured.style };
  }

  if (configured.colorMode === "strong" && coords.tone === "neutral") {
    return {
      borderColor: schemeTokens.borderStrong,
      borderWidth: effectiveWidth,
      borderStyle: configured.style,
    };
  }

  if (
    isDark &&
    coords.emphasis === "soft" &&
    coords.tier === "raised" &&
    coords.tone === "neutral" &&
    config.preset !== "neumorphic" &&
    material !== "clay" &&
    material !== "metallic"
  ) {
    return {
      borderColor: "rgba(255, 255, 255, 0.09)",
      borderWidth: Math.max(1, configured.width),
      borderStyle: configured.style,
    };
  }

  if (isDark && coords.emphasis === "soft" && coords.tone !== "neutral") {
    return {
      borderColor: formatColorWithAlpha(parseColorToOklch(ramp.step9), 0.28),
      borderWidth: Math.max(1, configured.width),
      borderStyle: configured.style,
    };
  }

  if (isDark && config.color.darkModel === "hairline" && configured.style === "hairline") {
    const hairlineAlpha = Number(Math.max(0.1, configured.opacity * 0.7).toFixed(3));
    return {
      borderColor: `rgba(255, 255, 255, ${hairlineAlpha})`,
      borderWidth: Math.max(1, configured.width),
      borderStyle: "hairline",
    };
  }

  let baseBorderColor: string;
  if (coords.tone === "neutral") {
    if (isDark && config.color.darkModel === "hairline") {
      const hairlineAlpha = Number(Math.max(0.1, configured.opacity * 0.7).toFixed(3));
      baseBorderColor = `rgba(255, 255, 255, ${hairlineAlpha})`;
    } else {
      baseBorderColor = schemeTokens.borderSubtle;
    }
  } else {
    baseBorderColor = formatColorWithAlpha(parseColorToOklch(ramp.step8), configured.opacity);
  }
  return {
    borderColor: baseBorderColor,
    borderWidth: effectiveWidth,
    borderStyle: configured.style,
  };
}

function resolveHoverGlow(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
): string | null {
  if (
    coords.state !== "hover" ||
    config.interaction.hover.glow <= 0 ||
    coords.emphasis === "ghost" ||
    coords.tier === "canvas" ||
    coords.tier === "recessed"
  ) {
    return null;
  }
  const isDark = schemeTokens.scheme === "dark";
  const glowAlpha = Math.min(0.4, config.interaction.hover.glow * (isDark ? 0.45 : 0.28));
  const glowRadius = Math.round(16 * Math.max(0.6, config.surface.elevation.offsetScale));
  const glowTone =
    config.surface.material === "crt-matte" && coords.tone === "neutral" ? "brand" : coords.tone;
  const glowColor = formatColorWithAlpha(
    parseColorToOklch(schemeTokens.ramps[glowTone].step9),
    glowAlpha,
  );
  return `0px 0px ${glowRadius}px ${glowColor}`;
}

function appendHoverGlow(baseShadow: string, hoverGlow: string | null): string {
  if (hoverGlow === null) {
    return baseShadow;
  }
  if (baseShadow === "none" || baseShadow.length === 0) {
    return hoverGlow;
  }
  return `${baseShadow}, ${hoverGlow}`;
}

function resolveRecessedElevation(
  config: ResolvedVolouxConfig,
  isDark: boolean,
): {
  readonly boxShadow: string;
  readonly elevationShadowOffset: { readonly width: number; readonly height: number };
  readonly elevationShadowRadius: number;
  readonly elevationShadowOpacity: number;
} {
  const { model, intensity, offsetScale } = config.surface.elevation;
  if (model === "neumorphic-dual") {
    const dist = Math.max(2, Math.round(4 * offsetScale));
    const blur = Math.round(dist * 2);
    const darkAlpha = Number(((isDark ? 0.52 : 0.18) * intensity).toFixed(3));
    const lightAlpha = Number(((isDark ? 0.08 : 0.8) * intensity).toFixed(3));
    return {
      boxShadow: `inset ${dist}px ${dist}px ${blur}px rgba(0, 0, 0, ${darkAlpha}), inset -${dist}px -${dist}px ${blur}px rgba(255, 255, 255, ${lightAlpha})`,
      elevationShadowOffset: { width: 0, height: 0 },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 0,
    };
  }
  if (model === "clay-puff") {
    const darkAlpha = Number(Math.min(0.4, (isDark ? 0.36 : 0.16) * intensity).toFixed(3));
    const lightAlpha = Number(Math.min(0.7, (isDark ? 0.14 : 0.6) * intensity).toFixed(3));
    return {
      boxShadow: `inset 0px 3px 8px rgba(0, 0, 0, ${darkAlpha}), inset 0px -2px 6px rgba(255, 255, 255, ${lightAlpha})`,
      elevationShadowOffset: { width: 0, height: 0 },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 0,
    };
  }
  if (model === "bevel-tactile") {
    const darkAlpha = Number(Math.min(0.55, (isDark ? 0.48 : 0.24) * intensity).toFixed(3));
    const lightAlpha = Number(Math.min(0.6, (isDark ? 0.14 : 0.55) * intensity).toFixed(3));
    return {
      boxShadow: `inset 0px 2px 4px rgba(0, 0, 0, ${darkAlpha}), inset 0px -1px 0px rgba(255, 255, 255, ${lightAlpha})`,
      elevationShadowOffset: { width: 0, height: 0 },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 0,
    };
  }
  if (model === "layered-shadow" || model === "ambient-glow") {
    const wellAlpha = Number(Math.min(0.32, (isDark ? 0.28 : 0.09) * intensity).toFixed(3));
    return {
      boxShadow: `inset 0px 1px 3px rgba(0, 0, 0, ${wellAlpha})`,
      elevationShadowOffset: { width: 0, height: 0 },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 0,
    };
  }
  return {
    boxShadow: "none",
    elevationShadowOffset: { width: 0, height: 0 },
    elevationShadowRadius: 0,
    elevationShadowOpacity: 0,
  };
}

function resolveElevation(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
): {
  readonly boxShadow: string;
  readonly elevationShadowOffset: { readonly width: number; readonly height: number };
  readonly elevationShadowRadius: number;
  readonly elevationShadowOpacity: number;
} {
  const { model, intensity, offsetScale } = config.surface.elevation;
  const tierMult = getTierElevationMultiplier(coords.tier);
  const isDark = schemeTokens.scheme === "dark";
  const isPressed = coords.state === "press";
  const isHovered = coords.state === "hover";
  const hoverGlow = resolveHoverGlow(schemeTokens, config, coords);

  if (
    coords.tier === "recessed" &&
    model !== "none" &&
    intensity > 0 &&
    coords.emphasis !== "ghost" &&
    coords.state !== "disabled"
  ) {
    return resolveRecessedElevation(config, isDark);
  }

  if (
    model === "none" ||
    intensity <= 0 ||
    tierMult === 0 ||
    coords.emphasis === "ghost" ||
    coords.state === "disabled"
  ) {
    return {
      boxShadow: coords.state === "disabled" ? "none" : appendHoverGlow("none", hoverGlow),
      elevationShadowOffset: { width: 0, height: 0 },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 0,
    };
  }

  if (model === "bottom-lip") {
    const lipY = Math.max(2, Math.round(4 * offsetScale * Math.min(1.25, tierMult)));
    let lipColor: string;
    if (coords.emphasis === "solid") {
      const baseOklch = parseColorToOklch(schemeTokens.ramps[coords.tone].step9);
      lipColor = oklchToSrgbHex({
        l: Math.max(0.05, baseOklch.l - 0.12),
        c: baseOklch.c,
        h: baseOklch.h,
        alpha: 1,
      });
    } else if (coords.tone !== "neutral") {
      lipColor = schemeTokens.ramps[coords.tone].step7;
    } else {
      lipColor = schemeTokens.hasCustomBorder
        ? schemeTokens.borderStrong
        : schemeTokens.ramps.neutral.step6;
    }
    let activeY = lipY;
    if (isPressed) {
      activeY = 0;
    } else if (isHovered) {
      activeY = lipY + 1;
    }
    return {
      boxShadow: appendHoverGlow(`0 ${activeY}px 0px 0px ${lipColor}`, hoverGlow),
      elevationShadowOffset: { width: 0, height: activeY },
      elevationShadowRadius: 0,
      elevationShadowOpacity: activeY > 0 ? 1 : 0,
    };
  }

  if (model === "hard-offset") {
    const baseOffset = Math.max(2, Math.round(4 * offsetScale * Math.min(1.5, tierMult)));
    let offset = baseOffset;
    if (isPressed) {
      offset = 1;
    } else if (isHovered) {
      offset = baseOffset + 1;
    }
    const { shadowTint } = config.surface.elevation;
    let shadowColor = schemeTokens.foreground;
    if (shadowTint === "tone" && coords.tone !== "neutral" && coords.emphasis !== "solid") {
      shadowColor = schemeTokens.ramps[coords.tone].step9;
    } else if (shadowTint === "brand") {
      shadowColor = schemeTokens.ramps.brand.step9;
    } else if (shadowTint === "neutral") {
      shadowColor = schemeTokens.ramps.neutral.step12;
    }
    return {
      boxShadow: appendHoverGlow(`${offset}px ${offset}px 0px ${shadowColor}`, hoverGlow),
      elevationShadowOffset: { width: offset, height: offset },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 1,
    };
  }

  if (model === "clay-puff") {
    const contactY = Math.max(1, Math.round(2 * tierMult * offsetScale));
    const contactBlur = Math.max(2, Math.round(4 * tierMult * offsetScale));
    const y = Math.max(6, Math.round(12 * tierMult * offsetScale));
    const blur = Math.max(12, Math.round(24 * tierMult * offsetScale));
    const contactAlpha = Math.min(0.35, Number(((isDark ? 0.3 : 0.1) * intensity).toFixed(3)));
    const outerAlpha = Math.min(0.45, Number(((isDark ? 0.38 : 0.16) * intensity).toFixed(3)));
    const innerDarkAlpha = Math.min(0.35, Number(((isDark ? 0.36 : 0.14) * intensity).toFixed(3)));
    const innerLightAlpha = Math.min(0.85, Number(((isDark ? 0.22 : 0.85) * intensity).toFixed(3)));
    const neutralOklch = parseColorToOklch(schemeTokens.ramps.neutral.step12);
    let tintBase: {
      readonly l: number;
      readonly c: number;
      readonly h: number;
      readonly alpha: number;
    };
    if (isDark) {
      if (coords.tone === "neutral") {
        tintBase = { l: 0.06, c: 0.01, h: neutralOklch.h, alpha: 1 };
      } else {
        const toneOklch = parseColorToOklch(schemeTokens.ramps[coords.tone].step9);
        tintBase = { l: 0.12, c: toneOklch.c * 0.6, h: toneOklch.h, alpha: 1 };
      }
    } else {
      tintBase =
        coords.tone === "neutral"
          ? neutralOklch
          : parseColorToOklch(schemeTokens.ramps[coords.tone].step11);
    }
    const contactColor = formatColorWithAlpha(tintBase, contactAlpha);
    const outerColor = formatColorWithAlpha(tintBase, outerAlpha);
    const innerShade = formatColorWithAlpha(tintBase, innerDarkAlpha);
    const innerLight = `rgba(255, 255, 255, ${innerLightAlpha})`;
    if (isPressed) {
      return {
        boxShadow: `0px 2px 6px ${outerColor}, inset 0px 3px 8px ${innerShade}, inset 0px -2px 6px ${innerLight}`,
        elevationShadowOffset: { width: 0, height: 2 },
        elevationShadowRadius: 6,
        elevationShadowOpacity: outerAlpha,
      };
    }
    const hoverBoost = isHovered ? 2 : 0;
    return {
      boxShadow: appendHoverGlow(
        `0 ${contactY}px ${contactBlur}px -1px ${contactColor}, 0 ${y + hoverBoost}px ${blur + hoverBoost * 2}px -6px ${outerColor}, inset 0 2px 4px ${innerLight}, inset 0 -4px 8px ${innerShade}`,
        hoverGlow,
      ),
      elevationShadowOffset: { width: 0, height: y + hoverBoost },
      elevationShadowRadius: blur + hoverBoost * 2,
      elevationShadowOpacity: outerAlpha,
    };
  }

  if (model === "bevel-tactile") {
    const keyY = Math.max(2, Math.round(3 * tierMult * offsetScale));
    const keyBlur = Math.max(4, Math.round(8 * tierMult * offsetScale));
    const tightAlpha = Math.min(0.42, Number(((isDark ? 0.38 : 0.14) * intensity).toFixed(3)));
    const dropAlpha = Math.min(0.5, Number(((isDark ? 0.44 : 0.16) * intensity).toFixed(3)));
    if (isPressed) {
      const pressDark = isDark ? 0.5 : 0.22;
      const pressLight = isDark ? 0.14 : 0.5;
      return {
        boxShadow: `inset 0px 2px 5px rgba(0, 0, 0, ${pressDark}), inset 0px -1px 0px rgba(255, 255, 255, ${pressLight})`,
        elevationShadowOffset: { width: 0, height: 0 },
        elevationShadowRadius: 0,
        elevationShadowOpacity: 0,
      };
    }
    return {
      boxShadow: appendHoverGlow(
        `0 1px 2px rgba(0, 0, 0, ${tightAlpha}), 0 ${keyY}px ${keyBlur}px -2px rgba(0, 0, 0, ${dropAlpha})`,
        hoverGlow,
      ),
      elevationShadowOffset: { width: 0, height: keyY },
      elevationShadowRadius: keyBlur,
      elevationShadowOpacity: dropAlpha,
    };
  }

  if (model === "neon-glow") {
    const hoverGlowFactor = isHovered ? config.interaction.hover.glow : 0;
    const neonRamp =
      coords.tone === "neutral" ? schemeTokens.ramps.brand : schemeTokens.ramps[coords.tone];
    const baseOklch = parseColorToOklch(neonRamp.step9);
    const plasmaOklch = isDark
      ? { l: 0.65, c: 0.24, h: baseOklch.h, alpha: 1 }
      : { l: baseOklch.l, c: Math.max(baseOklch.c, 0.18), h: baseOklch.h, alpha: 1 };
    if (isDark) {
      const midBlur = Math.max(6, Math.round(8 * tierMult * offsetScale));
      const wideBlur = Math.max(
        16,
        Math.round(22 * tierMult * offsetScale * (1 + hoverGlowFactor * 0.6)),
      );
      const coreAlpha = Math.min(0.85, Number((0.72 * intensity).toFixed(3)));
      const midAlpha = Math.min(0.6, Number((0.42 * intensity).toFixed(3)));
      const outerAlpha = Math.min(
        0.52,
        Number((0.28 * intensity + hoverGlowFactor * 0.24).toFixed(3)),
      );
      const coreGlow = formatColorWithAlpha(plasmaOklch, coreAlpha);
      const midGlow = formatColorWithAlpha(plasmaOklch, midAlpha);
      const outerGlow = formatColorWithAlpha(plasmaOklch, outerAlpha);
      return {
        boxShadow: `0px 0px 1px ${coreGlow}, 0px 0px ${midBlur}px ${midGlow}, 0px 0px ${wideBlur}px -4px ${outerGlow}`,
        elevationShadowOffset: { width: 0, height: 0 },
        elevationShadowRadius: wideBlur,
        elevationShadowOpacity: outerAlpha,
      };
    }
    const wideBlur = Math.max(
      10,
      Math.round(14 * tierMult * offsetScale * (1 + hoverGlowFactor * 0.5)),
    );
    const hairlineAlpha = Math.min(0.45, Number((0.32 * intensity).toFixed(3)));
    const directionalAlpha = Math.min(
      0.32,
      Number((0.18 * intensity + hoverGlowFactor * 0.16).toFixed(3)),
    );
    const hairlineGlow = formatColorWithAlpha(plasmaOklch, hairlineAlpha);
    const directionalGlow = formatColorWithAlpha(plasmaOklch, directionalAlpha);
    return {
      boxShadow: `0px 0px 1px ${hairlineGlow}, 0px 4px ${wideBlur}px -2px ${directionalGlow}`,
      elevationShadowOffset: { width: 0, height: 4 },
      elevationShadowRadius: wideBlur,
      elevationShadowOpacity: directionalAlpha,
    };
  }

  if (model === "neumorphic-dual") {
    const dist = Math.max(3, Math.round(6 * offsetScale * tierMult));
    const blur = Math.round(dist * 2);
    const canvasOklch = parseColorToOklch(schemeTokens.canvas);
    const darkAlpha = Number(Math.min(0.65, (isDark ? 0.55 : 0.28) * intensity).toFixed(3));
    const lightAlpha = Number(Math.min(0.95, (isDark ? 0.14 : 0.85) * intensity).toFixed(3));
    const darkOklch = {
      l: Math.max(0.02, canvasOklch.l - 0.14),
      c: canvasOklch.c * 1.1,
      h: canvasOklch.h,
      alpha: darkAlpha,
    };
    const lightOklch = {
      l: isDark ? Math.min(0.45, canvasOklch.l + 0.14) : Math.min(0.99, canvasOklch.l + 0.08),
      c: canvasOklch.c * (isDark ? 0.8 : 0.5),
      h: canvasOklch.h,
      alpha: lightAlpha,
    };
    const darkShadow = formatColorWithAlpha(darkOklch, darkAlpha);
    const lightShadow = formatColorWithAlpha(lightOklch, lightAlpha);
    if (isPressed) {
      return {
        boxShadow: `inset ${dist}px ${dist}px ${blur}px ${darkShadow}, inset -${dist}px -${dist}px ${blur}px ${lightShadow}`,
        elevationShadowOffset: { width: 0, height: 0 },
        elevationShadowRadius: 0,
        elevationShadowOpacity: 0,
      };
    }
    return {
      boxShadow: appendHoverGlow(
        `${dist}px ${dist}px ${blur}px ${darkShadow}, -${dist}px -${dist}px ${blur}px ${lightShadow}`,
        hoverGlow,
      ),
      elevationShadowOffset: { width: dist, height: dist },
      elevationShadowRadius: blur,
      elevationShadowOpacity: darkAlpha,
    };
  }

  if (model === "ambient-glow") {
    const spread = Math.max(8, Math.round(16 * tierMult * offsetScale));
    const y = Math.max(2, Math.round(6 * tierMult * offsetScale));
    const negSpread = Math.max(2, Math.round(4 * tierMult * offsetScale));
    const hoverBoost = isHovered ? config.interaction.hover.glow * 0.25 : 0;
    const contactAlpha = Number(Math.min(0.32, (isDark ? 0.28 : 0.06) * intensity).toFixed(3));
    const alpha = Number(
      Math.min(0.45, (isDark ? 0.34 : 0.14) * intensity + hoverBoost).toFixed(3),
    );
    const neutralStep9 = parseColorToOklch(schemeTokens.ramps.neutral.step9);
    const glowBase =
      isDark && coords.tone === "neutral"
        ? { l: 0.04, c: 0.01, h: neutralStep9.h, alpha: 1 }
        : parseColorToOklch(schemeTokens.ramps[coords.tone].step9);
    const contactColor = formatColorWithAlpha(glowBase, contactAlpha);
    const glowColor = formatColorWithAlpha(glowBase, alpha);
    return {
      boxShadow: `0 1px 2px ${contactColor}, 0 ${y}px ${spread}px -${negSpread}px ${glowColor}`,
      elevationShadowOffset: { width: 0, height: y },
      elevationShadowRadius: spread,
      elevationShadowOpacity: alpha,
    };
  }

  // layered-shadow
  let hoverMult = 1;
  if (isHovered) {
    hoverMult = 1.25;
  } else if (isPressed) {
    hoverMult = 0.65;
  }
  const keyY = Math.max(2, Math.round(6 * tierMult * offsetScale * hoverMult));
  const keyBlur = Math.max(4, Math.round(16 * tierMult * offsetScale * hoverMult));
  const keySpread = Math.max(1, Math.round(4 * tierMult * offsetScale));
  const ambY = Math.max(1, Math.round(tierMult * offsetScale));
  const ambBlur = Math.max(2, Math.round(2 * tierMult * offsetScale));
  const neutralOklch = parseColorToOklch(schemeTokens.ramps.neutral.step12);
  if (isDark) {
    const shadowBase = { l: 0.04, c: 0.01, h: neutralOklch.h, alpha: 1 };
    const darkBoost = config.color.darkModel === "shadow" ? 1.2 : 1;
    const keyAlpha = Math.min(0.52, Number((0.42 * intensity * darkBoost).toFixed(3)));
    const ambAlpha = Math.min(0.32, Number((0.24 * intensity * darkBoost).toFixed(3)));
    const ambColor = formatColorWithAlpha(shadowBase, ambAlpha);
    const keyColor = formatColorWithAlpha(shadowBase, keyAlpha);
    const layeredShadow = `0 ${ambY}px ${ambBlur}px ${ambColor}, 0 ${keyY}px ${keyBlur}px -${keySpread}px ${keyColor}, inset 0 1px 0 rgba(255, 255, 255, 0.06)`;
    return {
      boxShadow: appendHoverGlow(layeredShadow, hoverGlow),
      elevationShadowOffset: { width: 0, height: keyY },
      elevationShadowRadius: keyBlur,
      elevationShadowOpacity: keyAlpha,
    };
  }
  const ringAlpha = Math.min(0.16, Number((0.04 * intensity).toFixed(3)));
  const ambAlpha = Math.min(0.24, Number((0.05 * intensity).toFixed(3)));
  const keyAlpha = Math.min(0.36, Number((0.08 * intensity).toFixed(3)));
  const { shadowTint } = config.surface.elevation;
  let ringColor = `rgba(15, 23, 42, ${ringAlpha})`;
  let ambColor = `rgba(15, 23, 42, ${ambAlpha})`;
  let keyColor = `rgba(15, 23, 42, ${keyAlpha})`;
  if (shadowTint !== "neutral") {
    let tintSource = schemeTokens.foreground;
    if (shadowTint === "brand") {
      tintSource = schemeTokens.ramps.brand.step12;
    } else if (shadowTint === "tone") {
      tintSource = schemeTokens.ramps[coords.tone].step12;
    }
    const tintBase = parseColorToOklch(tintSource);
    ringColor = formatColorWithAlpha(tintBase, ringAlpha);
    ambColor = formatColorWithAlpha(tintBase, ambAlpha);
    keyColor = formatColorWithAlpha(tintBase, keyAlpha);
  }
  const layeredShadow = `0 0 0 1px ${ringColor}, 0 ${ambY}px ${ambBlur}px ${ambColor}, 0 ${keyY}px ${keyBlur}px -${keySpread}px ${keyColor}`;
  return {
    boxShadow: appendHoverGlow(layeredShadow, hoverGlow),
    elevationShadowOffset: { width: 0, height: keyY },
    elevationShadowRadius: keyBlur,
    elevationShadowOpacity: keyAlpha,
  };
}

function resolveFocusRingShadow(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
): string | null {
  const isFocused = coords.focused === true || coords.state === "focus";
  if (!isFocused) {
    return null;
  }
  const { width, offset, style } = config.interaction.focusRing;
  const ringColor = schemeTokens.focusRing;
  if (style === "glow") {
    const glow = formatColorWithAlpha(parseColorToOklch(ringColor), 0.45);
    return offset > 0
      ? `0 0 0 ${offset}px ${schemeTokens.canvas}, 0 0 0 ${offset + width}px ${ringColor}, 0 0 ${width * 4}px ${glow}`
      : `0 0 0 ${width}px ${ringColor}, 0 0 ${width * 4}px ${glow}`;
  }
  if (style === "double") {
    return `0 0 0 ${offset}px ${schemeTokens.canvas}, 0 0 0 ${offset + width}px ${ringColor}, 0 0 0 ${offset + width + 2}px ${schemeTokens.canvas}, 0 0 0 ${offset + width * 2 + 1}px ${schemeTokens.foreground}`;
  }
  if (offset > 0) {
    return `0 0 0 ${offset}px ${schemeTokens.canvas}, 0 0 0 ${offset + width}px ${ringColor}`;
  }
  return `0 0 0 ${width}px ${ringColor}`;
}

function resolveTransform(
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
): {
  readonly transformScale: number;
  readonly transformTranslateX: number;
  readonly transformTranslateY: number;
  readonly opacity: number;
} {
  if (coords.state === "disabled") {
    return { transformScale: 1, transformTranslateX: 0, transformTranslateY: 0, opacity: 0.48 };
  }
  if (coords.state === "loading") {
    return { transformScale: 1, transformTranslateX: 0, transformTranslateY: 0, opacity: 0.72 };
  }
  const isInstant = config.motion.reducedMotion === "instant";
  if (coords.state === "press") {
    if (config.interaction.press.effect === "none") {
      return { transformScale: 1, transformTranslateX: 0, transformTranslateY: 0, opacity: 1 };
    }
    if (isInstant) {
      return {
        transformScale: 1,
        transformTranslateX: 0,
        transformTranslateY: 0,
        opacity: config.interaction.press.opacity,
      };
    }
    const tierMult = getTierElevationMultiplier(coords.tier);
    if (config.surface.elevation.model === "bottom-lip" && tierMult > 0) {
      const lipY = Math.max(
        2,
        Math.round(4 * config.surface.elevation.offsetScale * Math.min(1.25, tierMult)),
      );
      return {
        transformScale: config.interaction.press.scale,
        transformTranslateX: 0,
        transformTranslateY: lipY,
        opacity: config.interaction.press.opacity,
      };
    }
    const baseOffset = Math.max(
      2,
      Math.round(4 * config.surface.elevation.offsetScale * Math.min(1.5, tierMult)),
    );
    const pressedOffset = 1;
    const indent =
      config.interaction.press.effect === "indent" &&
      config.surface.elevation.model === "hard-offset" &&
      tierMult > 0
        ? Math.max(1, baseOffset - pressedOffset)
        : 0;
    return {
      transformScale: config.interaction.press.scale,
      transformTranslateX: indent,
      transformTranslateY: indent,
      opacity: config.interaction.press.opacity,
    };
  }
  if (coords.state === "hover") {
    if (isInstant) {
      return { transformScale: 1, transformTranslateX: 0, transformTranslateY: 0, opacity: 1 };
    }
    const lift =
      coords.tier === "recessed" || coords.tier === "canvas" ? 0 : config.interaction.hover.lift;
    return {
      transformScale: 1,
      transformTranslateX: 0,
      transformTranslateY: lift === 0 ? 0 : -lift,
      opacity: 1,
    };
  }
  return { transformScale: 1, transformTranslateX: 0, transformTranslateY: 0, opacity: 1 };
}

function resolveSpecularGradient(
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
  angle: number,
  isDark: boolean,
  isReducedTransparency: boolean,
): string | null {
  if (isReducedTransparency || coords.emphasis === "ghost") {
    return null;
  }
  const { material, refraction } = config.surface;
  const isPressedIndent = coords.state === "press" && config.interaction.press.effect === "indent";
  if (coords.tier === "canvas" || coords.tier === "recessed" || isPressedIndent) {
    return null;
  }
  if (material === "crt-matte") {
    if (coords.tier !== "raised" && coords.tier !== "floating" && coords.tier !== "overlay") {
      return null;
    }
    const scanColor = isDark ? "rgba(255, 255, 255, 0.032)" : "rgba(0, 0, 0, 0.022)";
    return `repeating-linear-gradient(0deg, ${scanColor} 0px, ${scanColor} 1px, transparent 1px, transparent 3px)`;
  }
  if (material === "metallic") {
    const boost = Math.max(0.25, refraction.specularIntensity);
    const hiAlpha = Number(Math.min(0.42, (isDark ? 0.18 : 0.28) * boost).toFixed(3));
    const shadeAlpha = Number(Math.min(0.28, (isDark ? 0.22 : 0.08) * boost).toFixed(3));
    return `linear-gradient(${angle}deg, rgba(255, 255, 255, ${hiAlpha}) 0%, rgba(255, 255, 255, 0.02) 45%, rgba(0, 0, 0, ${shadeAlpha}) 100%)`;
  }
  if (material === "clay") {
    const boost = Math.max(0.25, refraction.specularIntensity);
    const hiAlpha = Number(Math.min(0.48, (isDark ? 0.14 : 0.36) * boost).toFixed(3));
    const shadeAlpha = Number(Math.min(0.2, (isDark ? 0.2 : 0.06) * boost).toFixed(3));
    return `linear-gradient(${angle}deg, rgba(255, 255, 255, ${hiAlpha}) 0%, rgba(255, 255, 255, 0) 52%, rgba(0, 0, 0, ${shadeAlpha}) 100%)`;
  }
  const specIntensity = refraction.specularIntensity;
  if (specIntensity <= 0) {
    return null;
  }
  let materialScale = 0.45;
  if (material === "paper") {
    materialScale = 0.22;
  } else if (material === "frosted") {
    materialScale = 0.32;
  }
  const schemeScale = isDark ? 0.3 : 0.75;
  const specularAlpha = Number(
    Math.min(0.65, specIntensity * materialScale * schemeScale).toFixed(3),
  );
  return `linear-gradient(${angle}deg, rgba(255, 255, 255, ${specularAlpha}) 0%, rgba(255, 255, 255, 0) 38%)`;
}

function resolveRimShadows(
  schemeTokens: SchemeTokenSet,
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
  borderStyle: SurfaceRecipe["borderStyle"],
  borderWidth: number,
  isDark: boolean,
  isReducedTransparency: boolean,
): string | null {
  if (isReducedTransparency || coords.emphasis === "ghost" || coords.tier === "canvas") {
    return null;
  }
  const isSuppressedRaisedRim =
    coords.tier === "recessed" ||
    (coords.state === "press" && config.interaction.press.effect === "indent");

  const { material } = config.surface;
  const isGlassSurface =
    coords.emphasis === "glass" ||
    ((material === "liquid-glass" || material === "frosted") && coords.emphasis !== "solid");

  if (!isSuppressedRaisedRim && isGlassSurface) {
    return isDark
      ? "inset 0 1px 0.5px rgba(255, 255, 255, 0.24), inset 0 -1px 0 rgba(0, 0, 0, 0.25)"
      : "inset 0 1px 0.5px rgba(255, 255, 255, 0.65), inset 0 -0.5px 0 rgba(255, 255, 255, 0.18)";
  }

  const rimShadows: string[] = [];
  const { fresnelEdge } = config.surface.refraction;

  const borderEmitsTopHighlight =
    borderWidth > 0 &&
    (borderStyle === "gradient-rim" || borderStyle === "top-highlight" || borderStyle === "bevel");
  const borderEmitsPerimeter = borderWidth > 0 && borderStyle === "inner-glow";

  if (!isSuppressedRaisedRim && fresnelEdge > 0) {
    const topAlpha = Number(Math.min(0.45, fresnelEdge * 0.24 * (isDark ? 0.85 : 1.1)).toFixed(3));
    const perimeterAlpha = Number(
      Math.min(0.28, fresnelEdge * 0.14 * (isDark ? 0.85 : 1.1)).toFixed(3),
    );
    if (!borderEmitsTopHighlight) {
      rimShadows.push(`inset 0 1px 0 rgba(255, 255, 255, ${topAlpha})`);
    }
    if (!borderEmitsPerimeter) {
      rimShadows.push(`inset 0 0 0 1px rgba(255, 255, 255, ${perimeterAlpha})`);
    }
  }

  if (!isSuppressedRaisedRim && borderWidth > 0 && borderStyle === "inner-glow") {
    const glowAlpha = isDark ? 0.16 : 0.45;
    rimShadows.push(`inset 0 0 0 1px rgba(255, 255, 255, ${glowAlpha})`);
  } else if (!isSuppressedRaisedRim && borderWidth > 0 && borderStyle === "gradient-rim") {
    const topBevel = isDark ? 0.22 : 0.55;
    const bottomBevel = isDark ? 0.28 : 0.1;
    rimShadows.push(
      `inset 0 1px 0 rgba(255, 255, 255, ${topBevel})`,
      `inset 0 -1px 0 rgba(0, 0, 0, ${bottomBevel})`,
    );
  } else if (!isSuppressedRaisedRim && borderWidth > 0 && borderStyle === "top-highlight") {
    const topLight = isDark ? 0.18 : 0.78;
    const bottomSeam = isDark ? 0.28 : 0.05;
    rimShadows.push(
      `inset 0 1px 0 rgba(255, 255, 255, ${topLight})`,
      `inset 0 -1px 0 rgba(0, 0, 0, ${bottomSeam})`,
    );
  } else if (!isSuppressedRaisedRim && borderWidth > 0 && borderStyle === "bevel") {
    const topHi = isDark ? 0.22 : 0.75;
    const bottomLo = isDark ? 0.32 : 0.14;
    rimShadows.push(
      `inset 0 1px 0 rgba(255, 255, 255, ${topHi})`,
      `inset 0 -1px 1px rgba(0, 0, 0, ${bottomLo})`,
    );
  } else if (borderWidth > 0 && borderStyle === "neon-edge") {
    const neonRamp =
      coords.tone === "neutral" ? schemeTokens.ramps.brand : schemeTokens.ramps[coords.tone];
    const neonInner = formatColorWithAlpha(parseColorToOklch(neonRamp.step9), isDark ? 0.34 : 0.2);
    rimShadows.push(`inset 0 0 8px ${neonInner}`);
  }

  return rimShadows.length > 0 ? rimShadows.join(", ") : null;
}

export function resolveSurfaceRecipe(
  tokens: CompiledTokenSet,
  coords: SurfaceCoordinates,
): SurfaceRecipe {
  const { config } = tokens;
  const schemeTokens = coords.scheme === "dark" ? tokens.dark : tokens.light;
  const isDark = coords.scheme === "dark";
  const isReducedTransparency = coords.reducedTransparency === true;

  // Layer 1: Base & tonal fill
  const layer1 = resolveLayer1Colors(schemeTokens, config, coords, isReducedTransparency);

  // Layer 2: Translucency & backdrop filter
  let tierBlurFactor = 1;
  if (coords.tier === "overlay") {
    tierBlurFactor = 1.2;
  } else if (coords.tier === "recessed") {
    tierBlurFactor = 0.65;
  }
  const effectiveBlur =
    config.surface.translucency.blur === 0 ? 16 : config.surface.translucency.blur;
  const backdropBlur = layer1.isGlassActive ? Math.round(effectiveBlur * tierBlurFactor) : 0;
  const backdropSaturation = backdropBlur > 0 ? config.surface.translucency.saturation : 1;

  // Layer 3: Refraction, specular highlight, Fresnel perimeter rim & border
  const angle = resolveLightAngle(config, coords);
  const border = resolveBorder(schemeTokens, config, coords);
  const specularGradient = resolveSpecularGradient(
    config,
    coords,
    angle,
    isDark,
    isReducedTransparency,
  );
  const fresnelRimGradient = resolveRimShadows(
    schemeTokens,
    config,
    coords,
    border.borderStyle,
    border.borderWidth,
    isDark,
    isReducedTransparency,
  );

  // Layer 4: Elevation, texture, focus ring & concentric geometry
  const elevation = resolveElevation(schemeTokens, config, coords);
  const focusRingShadow = resolveFocusRingShadow(schemeTokens, config, coords);
  const transform = resolveTransform(config, coords);
  const noiseOpacity =
    isReducedTransparency || coords.emphasis === "ghost" || coords.tier === "canvas"
      ? 0
      : config.surface.texture.noiseOpacity;
  const grainScale = config.surface.texture.grainScale;

  const cap = config.geometry.borderRadiusCap;
  const defaultPadding = coords.padding ?? tokens.spacing["2"] ?? 8;
  let borderRadius: number;
  if (coords.radius !== undefined) {
    borderRadius = Math.min(cap, Math.max(0, coords.radius));
  } else if (coords.tier === "canvas") {
    borderRadius = 0;
  } else if (coords.parentRadius !== undefined && config.geometry.concentricRadius) {
    borderRadius = Math.min(cap, computeConcentricRadius(coords.parentRadius, 0, true));
  } else {
    borderRadius = tokens.radii.md;
  }

  const rawInnerRadius = computeConcentricRadius(
    borderRadius,
    defaultPadding,
    config.geometry.concentricRadius,
  );
  const innerRadius = borderRadius > 0 ? Math.max(Math.min(4, borderRadius), rawInnerRadius) : 0;

  return {
    backgroundColor: layer1.backgroundColor,
    foregroundColor: layer1.foregroundColor,
    borderColor: border.borderColor,
    borderWidth: border.borderWidth,
    borderStyle: border.borderStyle,
    backdropBlur,
    backdropSaturation,
    specularGradient,
    fresnelRimGradient,
    boxShadow: elevation.boxShadow,
    elevationShadowOffset: elevation.elevationShadowOffset,
    elevationShadowRadius: elevation.elevationShadowRadius,
    elevationShadowOpacity: elevation.elevationShadowOpacity,
    noiseOpacity,
    grainScale,
    focusRingShadow,
    transformScale: transform.transformScale,
    transformTranslateX: transform.transformTranslateX,
    transformTranslateY: transform.transformTranslateY,
    opacity: transform.opacity,
    borderRadius,
    innerRadius,
  };
}
