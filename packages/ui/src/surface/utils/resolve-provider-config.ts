import { presetDefinitions, resolveConfig } from "@voloux/ui/config";

import type {
  PartialVolouxConfig,
  ResolvedVolouxConfig,
  VolouxConfig,
  VolouxPreset,
} from "@voloux/ui/config";

const DEFAULT_BASE_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "elevated",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 10 },
};

function isFullVolouxConfig(input: VolouxConfig | PartialVolouxConfig): input is VolouxConfig {
  return "version" in input;
}

function recoverBaseRadius(resolved: ResolvedVolouxConfig): number {
  const effectiveMultiplier = resolved.geometry.radiusMultiplier;
  if (effectiveMultiplier <= 0) {
    return DEFAULT_BASE_CONFIG.geometry.radiusBase;
  }
  const defaultEffective = Math.round(
    DEFAULT_BASE_CONFIG.geometry.radiusBase * effectiveMultiplier,
  );
  if (resolved.geometry.radiusBase === defaultEffective) {
    return DEFAULT_BASE_CONFIG.geometry.radiusBase;
  }
  return Math.round(resolved.geometry.radiusBase / effectiveMultiplier);
}

function toBaseVolouxConfig(resolved: ResolvedVolouxConfig): VolouxConfig {
  return {
    version: "1.0",
    preset: resolved.preset,
    palette: resolved.palette,
    typography: {
      fontFamily: { sans: resolved.typography.fontFamily.sans },
      baseSize: resolved.typography.baseSize,
    },
    geometry: {
      spacingUnit: resolved.geometry.spacingUnit,
      radiusBase: recoverBaseRadius(resolved),
    },
    color: resolved.color,
    surface: resolved.surface,
    typographyScale: {
      fontFamily: {
        display: resolved.typography.fontFamily.display,
        serif: resolved.typography.fontFamily.serif,
        mono: resolved.typography.fontFamily.mono,
      },
      roles: resolved.typography.roles,
      scaleRatio: resolved.typography.scaleRatio,
      weights: resolved.typography.weights,
      lineHeightScale: resolved.typography.lineHeightScale,
      letterSpacingOffset: resolved.typography.letterSpacingOffset,
      headingLetterSpacing: resolved.typography.headingLetterSpacing,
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
    motion: resolved.motion,
    interaction: resolved.interaction,
    layout: resolved.layout,
    icons: resolved.icons,
    defaults: resolved.defaults,
  };
}

const DEFAULT_SERIF_STACK: readonly string[] = ["Georgia", "serif"];
const DEFAULT_MONO_STACK: readonly string[] = ["ui-monospace", "SFMono-Regular", "monospace"];

function stacksEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function toPresetSwitchBaseConfig(
  resolved: ResolvedVolouxConfig,
  nextPreset: VolouxPreset,
): VolouxConfig {
  const parentPreset = presetDefinitions[resolved.preset];
  const parentType = parentPreset.typography;
  const parentRadiusCap = parentPreset.borderRadiusCap ?? 9999;
  const parentIconStroke = parentPreset.icons?.strokeWidth ?? 1.75;
  const parentIconLineCap = parentPreset.icons?.lineCap ?? "round";
  const parentDisplayStack =
    parentType?.defaultFontStacks?.display ?? resolved.typography.fontFamily.sans;
  const parentSerifStack = parentType?.defaultFontStacks?.serif ?? DEFAULT_SERIF_STACK;
  const parentMonoStack = parentType?.defaultFontStacks?.mono ?? DEFAULT_MONO_STACK;
  const parentScaleRatio = parentType?.scaleRatio ?? 1.2;
  const parentRegular = parentType?.weights?.regular ?? 400;
  const parentMedium = parentType?.weights?.medium ?? 500;
  const parentSemibold = parentType?.weights?.semibold ?? 600;
  const parentBold = parentType?.weights?.bold ?? 700;
  const parentLineHeightScale = parentType?.lineHeightScale ?? 1.45;
  const parentLetterSpacingOffset = parentType?.letterSpacingOffset ?? 0;
  const parentBodyRole = parentType?.bodyRole ?? "sans";
  const parentHeadingRole = parentType?.headingRole ?? "sans";
  const parentUiRole = parentType?.uiRole ?? "sans";
  const customBorderColorMode =
    resolved.surface.border.colorMode !== parentPreset.surface.border.colorMode
      ? resolved.surface.border.colorMode
      : undefined;
  const customShadowTint =
    resolved.surface.elevation.shadowTint !== parentPreset.surface.elevation.shadowTint
      ? resolved.surface.elevation.shadowTint
      : undefined;
  const preservedSurface =
    customBorderColorMode !== undefined || customShadowTint !== undefined
      ? {
          border:
            customBorderColorMode !== undefined ? { colorMode: customBorderColorMode } : undefined,
          elevation: customShadowTint !== undefined ? { shadowTint: customShadowTint } : undefined,
        }
      : undefined;

  return {
    version: "1.0",
    preset: nextPreset,
    palette: resolved.palette,
    typography: {
      fontFamily: { sans: resolved.typography.fontFamily.sans },
      baseSize: resolved.typography.baseSize,
    },
    geometry: {
      spacingUnit: resolved.geometry.spacingUnit,
      radiusBase: recoverBaseRadius(resolved),
    },
    color: {
      scheme: resolved.color.scheme,
      contrast:
        resolved.color.contrast !== parentPreset.color.contrast
          ? resolved.color.contrast
          : undefined,
      darkModel:
        resolved.color.darkModel !== parentPreset.color.darkModel
          ? resolved.color.darkModel
          : undefined,
      semantic: resolved.color.semantic,
      canvas: resolved.color.canvas,
      brand: resolved.color.brand,
      surface: resolved.color.surface,
      surfaceRecessed: resolved.color.surfaceRecessed,
      foreground: resolved.color.foreground,
      foregroundMuted: resolved.color.foregroundMuted,
      border: resolved.color.border,
      preserveBrandSeed: resolved.color.preserveBrandSeed,
      chromaScale:
        resolved.color.chromaScale !== parentPreset.color.chromaScale
          ? resolved.color.chromaScale
          : undefined,
    },
    surface: preservedSurface,
    typographyScale: {
      fontFamily: {
        display: stacksEqual(resolved.typography.fontFamily.display, parentDisplayStack)
          ? undefined
          : resolved.typography.fontFamily.display,
        serif: stacksEqual(resolved.typography.fontFamily.serif, parentSerifStack)
          ? undefined
          : resolved.typography.fontFamily.serif,
        mono: stacksEqual(resolved.typography.fontFamily.mono, parentMonoStack)
          ? undefined
          : resolved.typography.fontFamily.mono,
      },
      roles: {
        body:
          resolved.typography.roles.body !== parentBodyRole
            ? resolved.typography.roles.body
            : undefined,
        heading:
          resolved.typography.roles.heading !== parentHeadingRole
            ? resolved.typography.roles.heading
            : undefined,
        ui:
          resolved.typography.roles.ui !== parentUiRole ? resolved.typography.roles.ui : undefined,
      },
      scaleRatio:
        resolved.typography.scaleRatio !== parentScaleRatio
          ? resolved.typography.scaleRatio
          : undefined,
      weights: {
        regular:
          resolved.typography.weights.regular !== parentRegular
            ? resolved.typography.weights.regular
            : undefined,
        medium:
          resolved.typography.weights.medium !== parentMedium
            ? resolved.typography.weights.medium
            : undefined,
        semibold:
          resolved.typography.weights.semibold !== parentSemibold
            ? resolved.typography.weights.semibold
            : undefined,
        bold:
          resolved.typography.weights.bold !== parentBold
            ? resolved.typography.weights.bold
            : undefined,
      },
      lineHeightScale:
        resolved.typography.lineHeightScale !== parentLineHeightScale
          ? resolved.typography.lineHeightScale
          : undefined,
      letterSpacingOffset:
        resolved.typography.letterSpacingOffset !== parentLetterSpacingOffset
          ? resolved.typography.letterSpacingOffset
          : undefined,
      headingLetterSpacing: resolved.typography.headingLetterSpacing,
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
      borderRadiusCap:
        resolved.geometry.borderRadiusCap !== parentRadiusCap
          ? resolved.geometry.borderRadiusCap
          : undefined,
      radiusMultiplier:
        resolved.geometry.radiusMultiplier !== parentPreset.radiusMultiplier
          ? resolved.geometry.radiusMultiplier
          : undefined,
    },
    interaction: {
      haptics: resolved.interaction.haptics,
      audio: resolved.interaction.audio,
      gestures: resolved.interaction.gestures,
      dragAndDrop: resolved.interaction.dragAndDrop,
      resizing: resolved.interaction.resizing,
      scrubbing: resolved.interaction.scrubbing,
    },
    layout: resolved.layout,
    icons: {
      strokeWidth:
        resolved.icons.strokeWidth !== parentIconStroke ? resolved.icons.strokeWidth : undefined,
      lineCap: resolved.icons.lineCap !== parentIconLineCap ? resolved.icons.lineCap : undefined,
      opticalWeightMatch: resolved.icons.opticalWeightMatch,
      defaultSize: resolved.icons.defaultSize,
    },
    defaults: {
      button: {
        shape: resolved.defaults.button.shape,
        fontWeight: resolved.defaults.button.fontWeight,
        textTransform: resolved.defaults.button.textTransform,
      },
      input: {
        shape: resolved.defaults.input.shape,
        borderless: resolved.defaults.input.borderless,
      },
      card: resolved.defaults.card,
      badge: resolved.defaults.badge,
      tabs: resolved.defaults.tabs,
      avatar: resolved.defaults.avatar,
      toast: resolved.defaults.toast,
      switch: resolved.defaults.switch,
      date: resolved.defaults.date,
    },
  };
}

export function resolveProviderConfig(
  input: VolouxConfig | PartialVolouxConfig | undefined,
  parentConfig: ResolvedVolouxConfig | null,
): ResolvedVolouxConfig {
  if (input === undefined) {
    if (parentConfig !== null) {
      return parentConfig;
    }
    return resolveConfig(DEFAULT_BASE_CONFIG);
  }
  if (isFullVolouxConfig(input)) {
    return resolveConfig(input);
  }
  if (parentConfig === null) {
    return resolveConfig(DEFAULT_BASE_CONFIG, input);
  }
  if (input.preset !== undefined && input.preset !== parentConfig.preset) {
    return resolveConfig(toPresetSwitchBaseConfig(parentConfig, input.preset), input);
  }
  return resolveConfig(toBaseVolouxConfig(parentConfig), input);
}
