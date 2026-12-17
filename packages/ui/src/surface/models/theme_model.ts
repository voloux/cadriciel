import { BaseModel } from "@voloux/ui/core";

import type { PartialVolouxConfig, VolouxConfig, VolouxPreset } from "@voloux/ui/config";

import type { ProviderTheme } from "../types/provider_theme.js";

export class ThemeModel extends BaseModel<ProviderTheme> {
  static readonly DEFAULT_BASE_CONFIG: VolouxConfig = {
    version: "1.0",
    preset: "elevated",
    palette: { brand: "#2563EB", neutral: "#64748B" },
    typography: { fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 10 },
  };

  static isFullVolouxConfig(input: VolouxConfig | PartialVolouxConfig): input is VolouxConfig {
    return "version" in input;
  }

  /**
   * Drops the explicit overrides that describe a preset's look and feel (surface optics, motion
   * feel, press/hover/focus feedback, control emphasis) so a nested preset switch adopts the new
   * preset's own values, while brand identity (palette, color, typography, geometry, icons, layout)
   * and behavioral preferences (gestures, reduced motion, component shapes) keep flowing down.
   */
  static toPresetSwitchSource(source: VolouxConfig, nextPreset: VolouxPreset): VolouxConfig {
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
              atomicThemeSwitch: source.motion.atomicThemeSwitch,
              pauseOffscreenAnimations: source.motion.pauseOffscreenAnimations,
            },
      interaction: source.interaction === undefined ? undefined : otherInteraction,
      defaults:
        source.defaults === undefined
          ? undefined
          : { ...otherDefaults, button: buttonDefaults, input: inputDefaults },
    };
  }

  getTheme(): ProviderTheme {
    return this.getState();
  }

  setTheme(next: ProviderTheme): void {
    this.setState(next);
  }
}
