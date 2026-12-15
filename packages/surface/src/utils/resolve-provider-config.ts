import { presetDefinitions, resolveConfig } from "@voloux/config";

import type {
  PartialVolouxConfig,
  ResolvedVolouxConfig,
  VolouxConfig,
  VolouxPreset,
} from "@voloux/config";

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
  const parentPreset = presetDefinitions[resolved.preset];
  if (parentPreset.radiusMultiplier > 0) {
    return resolved.geometry.radiusBase / parentPreset.radiusMultiplier;
  }
  return DEFAULT_BASE_CONFIG.geometry.radiusBase;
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
      scaleRatio: resolved.typography.scaleRatio,
      weights: resolved.typography.weights,
      lineHeightScale: resolved.typography.lineHeightScale,
      letterSpacingOffset: resolved.typography.letterSpacingOffset,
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
    },
    motion: resolved.motion,
    interaction: resolved.interaction,
    layout: resolved.layout,
    icons: resolved.icons,
    defaults: resolved.defaults,
  };
}

function toPresetSwitchBaseConfig(
  resolved: ResolvedVolouxConfig,
  nextPreset: VolouxPreset,
): VolouxConfig {
  const parentPreset = presetDefinitions[resolved.preset];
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
      chromaScale:
        resolved.color.chromaScale !== parentPreset.color.chromaScale
          ? resolved.color.chromaScale
          : undefined,
    },
    typographyScale: {
      fontFamily: {
        display: resolved.typography.fontFamily.display,
        serif: resolved.typography.fontFamily.serif,
        mono: resolved.typography.fontFamily.mono,
      },
      scaleRatio: resolved.typography.scaleRatio,
      weights: resolved.typography.weights,
      lineHeightScale: resolved.typography.lineHeightScale,
      letterSpacingOffset: resolved.typography.letterSpacingOffset,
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
    },
    layout: resolved.layout,
    icons: resolved.icons,
    defaults: { toast: resolved.defaults.toast, date: resolved.defaults.date },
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
