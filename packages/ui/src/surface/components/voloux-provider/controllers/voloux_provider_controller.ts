import { BaseController } from "@voloux/ui/core";
import { RuntimeCssView } from "@voloux/ui/tokens";

import { ThemeController } from "../../../controllers/theme_controller.js";
import { VolouxProviderModel } from "../models/voloux_provider_model.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { MotionConfigContextValue } from "@voloux/ui/motion";

import type { ProviderTheme } from "../../../types/provider_theme.js";
import type { VolouxContextValue } from "../../../types/voloux_context_value.js";
import type { VolouxProviderState } from "../types/voloux_provider_state.js";

export class VolouxProviderController extends BaseController<
  VolouxProviderState,
  VolouxProviderModel
> {
  static readonly #RUNTIME_CSS_BODY: string = [
    RuntimeCssView.render(),
    '[data-vx-tilting="true"] { transition: transform 40ms linear, background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard) !important; }',
    "@media (prefers-reduced-motion: reduce) { [data-vx-preset] *, [data-vx-preset] *::before, [data-vx-preset] *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }",
  ].join("\n");

  static readonly #RUNTIME_CSS_CACHE = new Map<string, string>();

  constructor(model: VolouxProviderModel = new VolouxProviderModel()) {
    super(model);
  }

  static getRuntimeCss(cssLayer = "voloux"): string {
    const trimmed = cssLayer.trim();
    const layerName = trimmed.length > 0 ? trimmed : "voloux";
    const cached = VolouxProviderController.#RUNTIME_CSS_CACHE.get(layerName);
    if (cached !== undefined) {
      return cached;
    }
    const wrapped = `@layer ${layerName}.tokens, ${layerName}.base, ${layerName}.runtime, ${layerName}.components;\n@layer ${layerName} {\n${VolouxProviderController.#RUNTIME_CSS_BODY}\n}`;
    VolouxProviderController.#RUNTIME_CSS_CACHE.set(layerName, wrapped);
    return wrapped;
  }

  static resolveTheme(inputKey: string | null, parent: VolouxContextValue | null): ProviderTheme {
    const parentSource = parent === null ? null : parent.sourceConfig;
    const parentConfig = parent === null ? null : parent.config;
    const parentTokens = parent === null ? null : parent.tokens;
    return ThemeController.resolveTheme(inputKey, parentSource, parentConfig, parentTokens);
  }

  static resolveScheme(
    state: Readonly<VolouxProviderState>,
    propScheme: "system" | "light" | "dark" | undefined,
    configScheme: "system" | "light" | "dark",
    systemScheme: "light" | "dark",
  ): "light" | "dark" {
    const activeOverride =
      state.overrideScheme !== null && state.overridePropScheme === propScheme
        ? state.overrideScheme
        : null;
    const requestedScheme = activeOverride ?? propScheme ?? configScheme;
    return requestedScheme === "system" ? systemScheme : requestedScheme;
  }

  static buildMotionContextValue(
    resolvedConfig: ResolvedVolouxConfig,
    systemReducedMotion?: boolean,
  ): MotionConfigContextValue {
    if (systemReducedMotion === undefined) {
      return {
        profile: resolvedConfig.motion.profile,
        durationScale: resolvedConfig.motion.durationScale,
        reducedMotion: resolvedConfig.motion.reducedMotion,
        springs: resolvedConfig.motion.springs,
        easing: resolvedConfig.motion.easing,
        layoutTransitions: resolvedConfig.motion.layoutTransitions,
      };
    }
    return {
      profile: resolvedConfig.motion.profile,
      durationScale: resolvedConfig.motion.durationScale,
      reducedMotion: resolvedConfig.motion.reducedMotion,
      springs: resolvedConfig.motion.springs,
      easing: resolvedConfig.motion.easing,
      layoutTransitions: resolvedConfig.motion.layoutTransitions,
      systemReducedMotion,
    };
  }

  setSchemeOverride(
    propScheme: "system" | "light" | "dark" | undefined,
    nextScheme: "system" | "light" | "dark",
  ): void {
    this.model.setSchemeOverride(propScheme, nextScheme);
  }

  resolveEffectiveScheme(
    propScheme: "system" | "light" | "dark" | undefined,
    configScheme: "system" | "light" | "dark",
    systemScheme: "light" | "dark",
  ): "light" | "dark" {
    return VolouxProviderController.resolveScheme(
      this.getState(),
      propScheme,
      configScheme,
      systemScheme,
    );
  }
}
