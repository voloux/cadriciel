import { computeConcentricRadius, formatColorWithAlpha, parseColorToOklch } from "@voloux/tokens";

import type { ResolvedVolouxConfig } from "@voloux/config";
import type { CompiledTokenSet, SchemeTokenSet, TonalRamp } from "@voloux/tokens";

import type { SurfaceCoordinates } from "../types/surface-coordinates.js";
import type { SurfaceRecipe } from "../types/surface-recipe.js";
import type { SurfaceTier } from "../types/surface-tier.js";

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
  ramp: TonalRamp,
): { readonly bg: string; readonly fg: string } {
  const neutral = schemeTokens.ramps.neutral;
  const isDark = schemeTokens.scheme === "dark";
  const darkModel = config.color.darkModel;

  if (tier === "canvas") {
    return { bg: schemeTokens.canvas, fg: schemeTokens.foreground };
  }
  if (tier === "inverted") {
    return { bg: neutral.step12, fg: neutral.step1 };
  }
  if (tier === "recessed") {
    return { bg: neutral.step2, fg: schemeTokens.foreground };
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
    if (darkModel === "hairline" || darkModel === "shadow") {
      return { bg: neutral.step2, fg: schemeTokens.foreground };
    }
    // glass-luminance dark model
    if (tier === "overlay" || tier === "floating") {
      return { bg: neutral.step4, fg: schemeTokens.foreground };
    }
    return { bg: neutral.step3, fg: schemeTokens.foreground };
  }
  if (tier === "raised" || tier === "floating" || tier === "overlay") {
    return { bg: ramp.step1, fg: schemeTokens.foreground };
  }
  return { bg: neutral.step1, fg: schemeTokens.foreground };
}

function applyPaperTone(bg: string, isDark: boolean): string {
  if (isDark || bg === "transparent") {
    return bg;
  }
  const oklch = parseColorToOklch(bg);
  return formatColorWithAlpha(
    { l: oklch.l, c: Math.max(oklch.c, 0.005), h: 78, alpha: oklch.alpha },
    oklch.alpha,
  );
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
  const isGlassEmphasis = coords.emphasis === "glass";
  const isGlassMaterial = material === "liquid-glass" || material === "frosted";
  const isGlassActive =
    !isReducedTransparency &&
    coords.emphasis !== "ghost" &&
    (isGlassEmphasis || (isGlassMaterial && coords.emphasis !== "solid"));

  if (coords.emphasis === "solid") {
    if (coords.state === "hover" || isEffectivePress || coords.state === "selected") {
      return { backgroundColor: ramp.step10, foregroundColor: ramp.onSolid, isGlassActive: false };
    }
    return { backgroundColor: ramp.step9, foregroundColor: ramp.onSolid, isGlassActive: false };
  }

  if (coords.emphasis === "ghost") {
    if (isEffectivePress) {
      return { backgroundColor: ramp.step4, foregroundColor: ramp.step11, isGlassActive: false };
    }
    if (coords.state === "hover" || coords.state === "selected") {
      return { backgroundColor: ramp.step3, foregroundColor: ramp.step11, isGlassActive: false };
    }
    return {
      backgroundColor: "transparent",
      foregroundColor: coords.tone === "neutral" ? schemeTokens.foreground : ramp.step11,
      isGlassActive: false,
    };
  }

  if (coords.emphasis === "outline") {
    const base = resolveTierBaseColor(schemeTokens, config, coords.tier, neutral);
    if (isEffectivePress) {
      return { backgroundColor: ramp.step4, foregroundColor: ramp.step11, isGlassActive: false };
    }
    if (coords.state === "hover" || coords.state === "selected") {
      return { backgroundColor: ramp.step3, foregroundColor: ramp.step11, isGlassActive: false };
    }
    const bg = material === "paper" ? applyPaperTone(base.bg, isDark) : base.bg;
    return {
      backgroundColor: bg,
      foregroundColor: coords.tone === "neutral" ? base.fg : ramp.step11,
      isGlassActive: false,
    };
  }

  if (isGlassActive) {
    const baseColor = coords.tone === "neutral" ? neutral.step2 : ramp.step3;
    const oklch = parseColorToOklch(baseColor);
    const darkBoost = isDark && config.color.darkModel === "glass-luminance" ? 0.08 : 0;
    const frostedOpacityBoost = material === "frosted" ? 0.08 : 0;
    let stateDelta = 0;
    if (coords.state === "hover") {
      stateDelta = 0.06;
    } else if (isEffectivePress) {
      stateDelta = 0.1;
    }
    const targetAlpha = Math.min(
      0.95,
      config.surface.translucency.opacity + frostedOpacityBoost + stateDelta,
    );
    const tintedOklch = {
      l: Math.min(0.98, oklch.l + darkBoost),
      c: oklch.c * (1 + config.surface.translucency.tintStrength),
      h: oklch.h,
      alpha: targetAlpha,
    };
    return {
      backgroundColor: formatColorWithAlpha(tintedOklch, targetAlpha),
      foregroundColor: coords.tone === "neutral" ? schemeTokens.foreground : ramp.step12,
      isGlassActive: true,
    };
  }

  // Soft emphasis or reduced-transparency opaque fallback for glass
  if (isGlassEmphasis && isReducedTransparency) {
    const opaqueBase =
      coords.tone === "neutral"
        ? resolveTierBaseColor(schemeTokens, config, coords.tier, neutral)
        : { bg: ramp.step3, fg: ramp.step12 };
    return { backgroundColor: opaqueBase.bg, foregroundColor: opaqueBase.fg, isGlassActive: false };
  }

  if (coords.tone === "neutral") {
    const base = resolveTierBaseColor(schemeTokens, config, coords.tier, neutral);
    if (isEffectivePress) {
      return { backgroundColor: neutral.step4, foregroundColor: base.fg, isGlassActive: false };
    }
    if (coords.state === "hover" || coords.state === "selected") {
      return { backgroundColor: neutral.step3, foregroundColor: base.fg, isGlassActive: false };
    }
    const bg = material === "paper" ? applyPaperTone(base.bg, isDark) : base.bg;
    return { backgroundColor: bg, foregroundColor: base.fg, isGlassActive: false };
  }

  if (isEffectivePress) {
    return { backgroundColor: ramp.step5, foregroundColor: ramp.step12, isGlassActive: false };
  }
  if (coords.state === "hover" || coords.state === "selected") {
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

  if (coords.state === "invalid") {
    return {
      borderColor: dangerRamp.step9,
      borderWidth: Math.max(1.5, configured.width),
      borderStyle: "solid",
    };
  }

  if (coords.emphasis === "ghost") {
    if (coords.state === "selected") {
      return { borderColor: ramp.step8, borderWidth: 1, borderStyle: "solid" };
    }
    return { borderColor: "transparent", borderWidth: 0, borderStyle: "none" };
  }

  if (coords.emphasis === "outline") {
    const width = Math.max(1, configured.width);
    const color = coords.state === "hover" || coords.state === "selected" ? ramp.step9 : ramp.step8;
    return { borderColor: color, borderWidth: width, borderStyle: "solid" };
  }

  if (config.preset === "brutalist" || config.preset === "high-contrast") {
    return {
      borderColor: schemeTokens.foreground,
      borderWidth: Math.max(2, configured.width),
      borderStyle: "solid",
    };
  }

  if (schemeTokens.scheme === "dark" && config.color.darkModel === "hairline") {
    return {
      borderColor: schemeTokens.borderStrong,
      borderWidth: Math.max(1, configured.width),
      borderStyle: "hairline",
    };
  }

  if (configured.style === "none" || configured.width === 0) {
    return { borderColor: "transparent", borderWidth: 0, borderStyle: "none" };
  }

  const effectiveWidth =
    configured.style === "hairline" ? Math.min(1, configured.width) : configured.width;
  const baseBorderColor =
    coords.tone === "neutral"
      ? schemeTokens.borderSubtle
      : formatColorWithAlpha(parseColorToOklch(ramp.step8), configured.opacity);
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
    coords.emphasis === "ghost"
  ) {
    return null;
  }
  const isDark = schemeTokens.scheme === "dark";
  const glowAlpha = Math.min(0.4, config.interaction.hover.glow * (isDark ? 0.45 : 0.28));
  const glowRadius = Math.round(16 * Math.max(0.6, config.surface.elevation.offsetScale));
  const glowColor = formatColorWithAlpha(
    parseColorToOklch(schemeTokens.ramps[coords.tone].step9),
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

  if (model === "hard-offset") {
    const baseOffset = Math.max(2, Math.round(4 * offsetScale * Math.min(1.5, tierMult)));
    let offset = baseOffset;
    if (isPressed) {
      offset = 1;
    } else if (isHovered) {
      offset = baseOffset + 1;
    }
    const shadowColor = schemeTokens.foreground;
    return {
      boxShadow: appendHoverGlow(`${offset}px ${offset}px 0px ${shadowColor}`, hoverGlow),
      elevationShadowOffset: { width: offset, height: offset },
      elevationShadowRadius: 0,
      elevationShadowOpacity: 1,
    };
  }

  if (model === "neumorphic-dual") {
    const dist = Math.max(3, Math.round(6 * offsetScale * tierMult));
    const blur = Math.round(dist * 2);
    const darkAlpha = isDark ? 0.55 : 0.18;
    const lightAlpha = isDark ? 0.08 : 0.85;
    const darkShadow = `rgba(0, 0, 0, ${Number((darkAlpha * intensity).toFixed(3))})`;
    const lightShadow = `rgba(255, 255, 255, ${Number((lightAlpha * intensity).toFixed(3))})`;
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
      elevationShadowOpacity: Number((darkAlpha * intensity).toFixed(3)),
    };
  }

  if (model === "ambient-glow") {
    const spread = Math.round(14 * tierMult * offsetScale);
    const y = Math.round(6 * tierMult * offsetScale);
    const hoverBoost = isHovered ? config.interaction.hover.glow * 0.25 : 0;
    const alpha = Math.min(0.45, (isDark ? 0.34 : 0.14) * intensity + hoverBoost);
    const glowColor = formatColorWithAlpha(
      parseColorToOklch(schemeTokens.ramps[coords.tone].step9),
      alpha,
    );
    return {
      boxShadow: `0px ${y}px ${spread}px ${glowColor}`,
      elevationShadowOffset: { width: 0, height: y },
      elevationShadowRadius: spread,
      elevationShadowOpacity: Number(alpha.toFixed(3)),
    };
  }

  // layered-shadow
  let hoverMult = 1;
  if (isHovered) {
    hoverMult = 1.25;
  } else if (isPressed) {
    hoverMult = 0.65;
  }
  const keyY = Math.max(1, Math.round(4 * tierMult * offsetScale * hoverMult));
  const keyBlur = Math.max(2, Math.round(12 * tierMult * offsetScale * hoverMult));
  const ambY = Math.max(1, Math.round(tierMult * offsetScale));
  const ambBlur = Math.max(2, Math.round(3 * tierMult * offsetScale));
  let darkFactor = 1;
  if (isDark && config.color.darkModel === "shadow") {
    darkFactor = 1.5;
  } else if (isDark) {
    darkFactor = 1.2;
  }
  const keyAlpha = Math.min(0.5, Number((0.12 * intensity * darkFactor).toFixed(3)));
  const ambAlpha = Math.min(0.35, Number((0.06 * intensity * darkFactor).toFixed(3)));
  const shadowBase = parseColorToOklch(schemeTokens.ramps.neutral.step12);
  const ambColor = formatColorWithAlpha(shadowBase, ambAlpha);
  const keyColor = formatColorWithAlpha(shadowBase, keyAlpha);
  const layeredShadow = `0px ${ambY}px ${ambBlur}px ${ambColor}, 0px ${keyY}px ${keyBlur}px ${keyColor}`;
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
  if (coords.state !== "focus") {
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
    return `0 0 0 ${offset}px ${schemeTokens.canvas}, 0 0 0 ${offset + width}px ${ringColor}`;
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
  readonly transformTranslateY: number;
  readonly opacity: number;
} {
  if (coords.state === "disabled") {
    return { transformScale: 1, transformTranslateY: 0, opacity: 0.48 };
  }
  if (coords.state === "loading") {
    return { transformScale: 1, transformTranslateY: 0, opacity: 0.72 };
  }
  if (coords.state === "press") {
    const indentY =
      config.interaction.press.effect === "indent" &&
      config.surface.elevation.model === "hard-offset"
        ? Math.max(1, Math.round(2 * config.surface.elevation.offsetScale))
        : 0;
    return {
      transformScale: config.interaction.press.scale,
      transformTranslateY: indentY,
      opacity: config.interaction.press.opacity,
    };
  }
  if (coords.state === "hover") {
    const lift = coords.tier === "recessed" ? 0 : config.interaction.hover.lift;
    return { transformScale: 1, transformTranslateY: lift === 0 ? 0 : -lift, opacity: 1 };
  }
  return { transformScale: 1, transformTranslateY: 0, opacity: 1 };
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
  if (material === "metallic") {
    const boost = Math.max(0.25, refraction.specularIntensity);
    const hiAlpha = Number(Math.min(0.42, (isDark ? 0.18 : 0.28) * boost).toFixed(3));
    const shadeAlpha = Number(Math.min(0.28, (isDark ? 0.22 : 0.08) * boost).toFixed(3));
    return `linear-gradient(${angle}deg, rgba(255, 255, 255, ${hiAlpha}) 0%, rgba(255, 255, 255, 0.02) 45%, rgba(0, 0, 0, ${shadeAlpha}) 100%)`;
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
  const specularAlpha = Number(Math.min(0.65, specIntensity * materialScale).toFixed(3));
  return `linear-gradient(${angle}deg, rgba(255, 255, 255, ${specularAlpha}) 0%, rgba(255, 255, 255, 0) 55%)`;
}

function resolveRimShadows(
  config: ResolvedVolouxConfig,
  coords: SurfaceCoordinates,
  borderStyle: SurfaceRecipe["borderStyle"],
  borderWidth: number,
  isDark: boolean,
  isReducedTransparency: boolean,
): string | null {
  if (isReducedTransparency || coords.emphasis === "ghost") {
    return null;
  }
  const rimShadows: string[] = [];
  const { fresnelEdge, index: refractionIndex, chromaticAberration } = config.surface.refraction;
  const refractionFactor = Math.max(0.5, Math.min(2, refractionIndex));

  if (fresnelEdge > 0) {
    const topAlpha = Number(
      Math.min(0.45, fresnelEdge * 0.24 * refractionFactor * (isDark ? 0.85 : 1.1)).toFixed(3),
    );
    const perimeterAlpha = Number(
      Math.min(0.28, fresnelEdge * 0.14 * refractionFactor * (isDark ? 0.85 : 1)).toFixed(3),
    );
    rimShadows.push(
      `inset 0 1px 0 rgba(255, 255, 255, ${topAlpha})`,
      `inset 0 0 0 1px rgba(255, 255, 255, ${perimeterAlpha})`,
    );
  }

  if (chromaticAberration > 0) {
    const caAlpha = Number(Math.min(0.35, chromaticAberration * 0.9).toFixed(3));
    rimShadows.push(
      `inset 1px 0 0 rgba(255, 80, 120, ${caAlpha})`,
      `inset -1px 0 0 rgba(80, 180, 255, ${caAlpha})`,
    );
  }

  if (borderWidth > 0 && borderStyle === "inner-glow") {
    const glowAlpha = isDark ? 0.16 : 0.45;
    rimShadows.push(`inset 0 0 0 1px rgba(255, 255, 255, ${glowAlpha})`);
  } else if (borderWidth > 0 && borderStyle === "gradient-rim") {
    const topBevel = isDark ? 0.22 : 0.55;
    const bottomBevel = isDark ? 0.28 : 0.1;
    rimShadows.push(
      `inset 0 1px 0 rgba(255, 255, 255, ${topBevel})`,
      `inset 0 -1px 0 rgba(0, 0, 0, ${bottomBevel})`,
    );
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
  const materialBlurFactor = config.surface.material === "frosted" ? 0.85 : 1;
  const backdropBlur = layer1.isGlassActive
    ? Math.round(config.surface.translucency.blur * tierBlurFactor * materialBlurFactor)
    : 0;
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
  const noiseOpacity = isReducedTransparency ? 0 : config.surface.texture.noiseOpacity;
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

  const innerRadius = computeConcentricRadius(
    borderRadius,
    defaultPadding,
    config.geometry.concentricRadius,
  );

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
    transformTranslateY: transform.transformTranslateY,
    opacity: transform.opacity,
    borderRadius,
    innerRadius,
  };
}
