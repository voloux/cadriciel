import { BaseModel } from "../../core/mvc/index.js";

import type { ResolvedVolouxConfig } from "../types/resolved_voloux_config.js";
import type { VolouxConfig } from "../types/voloux_config.js";

export class ConfigModel extends BaseModel<ResolvedVolouxConfig> {
  readonly #initialSource: VolouxConfig;
  #source: VolouxConfig;

  constructor(initialState: ResolvedVolouxConfig, initialSource?: VolouxConfig) {
    super(initialState);
    const resolvedSource = initialSource ?? ConfigModel.#toSourceConfig(initialState);
    this.#initialSource = resolvedSource;
    this.#source = resolvedSource;
  }

  getResolved(): ResolvedVolouxConfig {
    return this.getState();
  }

  getSource(): VolouxConfig {
    return this.#source;
  }

  setResolved(next: ResolvedVolouxConfig, nextSource?: VolouxConfig): void {
    this.#source = nextSource ?? ConfigModel.#toSourceConfig(next);
    this.setState(next);
  }

  override reset(nextInitialState?: ResolvedVolouxConfig): void {
    this.#source =
      nextInitialState === undefined
        ? this.#initialSource
        : ConfigModel.#toSourceConfig(nextInitialState);
    super.reset(nextInitialState);
  }

  static #toSourceConfig(resolved: ResolvedVolouxConfig): VolouxConfig {
    const unscaledRadiusBase =
      resolved.geometry.radiusMultiplier === 0
        ? 0
        : Math.min(
            9999,
            Math.max(
              0,
              Math.round(resolved.geometry.radiusBase / resolved.geometry.radiusMultiplier),
            ),
          );
    return {
      version: resolved.version,
      preset: resolved.preset,
      palette: resolved.palette,
      typography: {
        fontFamily: { sans: resolved.typography.fontFamily.sans },
        baseSize: resolved.typography.baseSize,
      },
      geometry: { spacingUnit: resolved.geometry.spacingUnit, radiusBase: unscaledRadiusBase },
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
        overlineTransform: resolved.typography.overlineTransform,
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
}
