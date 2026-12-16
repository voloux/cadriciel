import { mergeConfig } from "@voloux/ui/config";

import type { PartialVolouxConfig, VolouxConfig, VolouxPreset } from "@voloux/ui/config";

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

/**
 * Drops the explicit overrides that describe a preset's look and feel (surface optics, motion feel,
 * press/hover/focus feedback, control emphasis) so a nested preset switch adopts the new preset's
 * own values, while brand identity (palette, color, typography, geometry, icons, layout) and
 * behavioral preferences (gestures, reduced motion, component shapes) keep flowing down.
 */
function toPresetSwitchSource(source: VolouxConfig, nextPreset: VolouxPreset): VolouxConfig {
  const borderColorMode = source.surface?.border?.colorMode;
  const shadowTint = source.surface?.elevation?.shadowTint;
  const { button, input, sheet: _sheet, ...otherDefaults } = source.defaults ?? {};
  const { emphasis: _buttonEmphasis, ...buttonDefaults } = button ?? {};
  const { emphasis: _inputEmphasis, ...inputDefaults } = input ?? {};
  const {
    press: _press,
    hover: _hover,
    focusRing: _focusRing,
    ...otherInteraction
  } = source.interaction ?? {};

  return {
    ...source,
    preset: nextPreset,
    surface:
      borderColorMode === undefined && shadowTint === undefined
        ? undefined
        : {
            border: borderColorMode === undefined ? undefined : { colorMode: borderColorMode },
            elevation: shadowTint === undefined ? undefined : { shadowTint },
          },
    motion:
      source.motion === undefined
        ? undefined
        : {
            reducedMotion: source.motion.reducedMotion,
            layoutTransitions: source.motion.layoutTransitions,
          },
    interaction: source.interaction === undefined ? undefined : otherInteraction,
    defaults:
      source.defaults === undefined
        ? undefined
        : { ...otherDefaults, button: buttonDefaults, input: inputDefaults },
  };
}

/**
 * Computes the explicit (unresolved) configuration a provider contributes to its subtree. Nested
 * providers merge their partial override into the parent's _source_ config rather than into its
 * resolved config, so derived values (such as the preset-scaled radius) are always recomputed from
 * the exact values the application supplied.
 */
export function resolveProviderSource(
  input: VolouxConfig | PartialVolouxConfig | undefined,
  parentSource: VolouxConfig | null,
): VolouxConfig {
  if (input === undefined) {
    return parentSource ?? DEFAULT_BASE_CONFIG;
  }
  if (isFullVolouxConfig(input)) {
    return input;
  }
  if (parentSource === null) {
    return mergeConfig(DEFAULT_BASE_CONFIG, input);
  }
  if (input.preset !== undefined && input.preset !== parentSource.preset) {
    return mergeConfig(toPresetSwitchSource(parentSource, input.preset), input);
  }
  return mergeConfig(parentSource, input);
}
