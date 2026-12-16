import type { ResolvedVolouxConfig, VolouxConfig } from "@voloux/ui/config";

function compactSchemePair(pair: {
  readonly light?: string | undefined;
  readonly dark?: string | undefined;
}): { readonly light?: string | undefined; readonly dark?: string | undefined } | undefined {
  const result: { light?: string; dark?: string } = {};
  if (pair.light !== undefined) {
    result.light = pair.light;
  }
  if (pair.dark !== undefined) {
    result.dark = pair.dark;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function materializeFullConfig(
  resolved: ResolvedVolouxConfig,
  sourceRadiusBase: number,
): VolouxConfig {
  const semanticEntries: Record<string, string> = {};
  for (const [key, value] of Object.entries(resolved.color.semantic)) {
    if (value !== undefined) {
      semanticEntries[key] = value;
    }
  }

  const canvasPair = compactSchemePair(resolved.color.canvas);
  const brandPair = compactSchemePair(resolved.color.brand);
  const surfacePair = compactSchemePair(resolved.color.surface);
  const surfaceRecessedPair = compactSchemePair(resolved.color.surfaceRecessed);
  const foregroundPair = compactSchemePair(resolved.color.foreground);
  const foregroundMutedPair = compactSchemePair(resolved.color.foregroundMuted);
  const borderPair = compactSchemePair(resolved.color.border);

  return {
    $schema: "https://voloux.dev/schemas/config-v1.json",
    version: "1.0",
    preset: resolved.preset,
    palette: { brand: resolved.palette.brand, neutral: resolved.palette.neutral },
    typography: {
      fontFamily: { sans: [...resolved.typography.fontFamily.sans] },
      baseSize: resolved.typography.baseSize,
    },
    geometry: {
      spacingUnit: resolved.geometry.spacingUnit,
      radiusBase: Math.max(0, Math.min(9999, Math.round(sourceRadiusBase))),
    },
    color: {
      scheme: resolved.color.scheme,
      contrast: resolved.color.contrast,
      darkModel: resolved.color.darkModel,
      ...(Object.keys(semanticEntries).length > 0 ? { semantic: semanticEntries } : {}),
      ...(canvasPair !== undefined ? { canvas: canvasPair } : {}),
      ...(brandPair !== undefined ? { brand: brandPair } : {}),
      ...(surfacePair !== undefined ? { surface: surfacePair } : {}),
      ...(surfaceRecessedPair !== undefined ? { surfaceRecessed: surfaceRecessedPair } : {}),
      ...(foregroundPair !== undefined ? { foreground: foregroundPair } : {}),
      ...(foregroundMutedPair !== undefined ? { foregroundMuted: foregroundMutedPair } : {}),
      ...(borderPair !== undefined ? { border: borderPair } : {}),
      preserveBrandSeed: resolved.color.preserveBrandSeed,
      chromaScale: resolved.color.chromaScale,
    },
    surface: {
      material: resolved.surface.material,
      translucency: { ...resolved.surface.translucency },
      refraction: { ...resolved.surface.refraction },
      border: { ...resolved.surface.border },
      elevation: { ...resolved.surface.elevation },
      texture: { ...resolved.surface.texture },
    },
    typographyScale: {
      fontFamily: {
        display: [...resolved.typography.fontFamily.display],
        serif: [...resolved.typography.fontFamily.serif],
        mono: [...resolved.typography.fontFamily.mono],
      },
      roles: { ...resolved.typography.roles },
      scaleRatio: resolved.typography.scaleRatio,
      weights: { ...resolved.typography.weights },
      lineHeightScale: resolved.typography.lineHeightScale,
      letterSpacingOffset: resolved.typography.letterSpacingOffset,
      ...(resolved.typography.headingLetterSpacing !== undefined
        ? { headingLetterSpacing: resolved.typography.headingLetterSpacing }
        : {}),
      headingTransform: resolved.typography.headingTransform,
      uiTransform: resolved.typography.uiTransform,
      tabularNumerals: resolved.typography.tabularNumerals,
      opticalSizing: resolved.typography.opticalSizing,
      maxFontScale: resolved.typography.maxFontScale,
    },
    geometryScale: {
      density: resolved.geometry.density,
      concentricRadius: resolved.geometry.concentricRadius,
      touchTargetMin: resolved.geometry.touchTargetMin,
      controlHeightRatio: resolved.geometry.controlHeightRatio,
      borderRadiusCap: resolved.geometry.borderRadiusCap,
      radiusMultiplier: resolved.geometry.radiusMultiplier,
    },
    motion: {
      profile: resolved.motion.profile,
      durationScale: resolved.motion.durationScale,
      springs: {
        micro: { ...resolved.motion.springs.micro },
        standard: { ...resolved.motion.springs.standard },
        expressive: { ...resolved.motion.springs.expressive },
      },
      easing: {
        enter: [...resolved.motion.easing.enter],
        exit: [...resolved.motion.easing.exit],
        standard: [...resolved.motion.easing.standard],
      },
      reducedMotion: resolved.motion.reducedMotion,
      layoutTransitions: resolved.motion.layoutTransitions,
    },
    interaction: {
      press: { ...resolved.interaction.press },
      hover: { ...resolved.interaction.hover },
      focusRing: { ...resolved.interaction.focusRing },
      haptics: resolved.interaction.haptics,
      audio: resolved.interaction.audio,
      gestures: { ...resolved.interaction.gestures },
      dragAndDrop: { ...resolved.interaction.dragAndDrop },
      resizing: { ...resolved.interaction.resizing },
      scrubbing: { ...resolved.interaction.scrubbing },
    },
    layout: {
      breakpoints: { ...resolved.layout.breakpoints },
      direction: resolved.layout.direction,
      safeArea: resolved.layout.safeArea,
      zIndex: { ...resolved.layout.zIndex },
      scrollbar: resolved.layout.scrollbar,
      adaptivePresentation: resolved.layout.adaptivePresentation,
    },
    icons: { ...resolved.icons },
    defaults: {
      button: { ...resolved.defaults.button },
      input: { ...resolved.defaults.input },
      card: { ...resolved.defaults.card },
      badge: { ...resolved.defaults.badge },
      tabs: { ...resolved.defaults.tabs },
      avatar: { ...resolved.defaults.avatar },
      sheet: { ...resolved.defaults.sheet },
      toast: { ...resolved.defaults.toast },
      switch: { ...resolved.defaults.switch },
      date: { ...resolved.defaults.date },
    },
  };
}
