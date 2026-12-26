import { BaseView } from "@voloux/ui/core";
import { FocusRingCssVarsView, MotionCssVarsView, TonalFillResolver } from "@voloux/ui/tokens";

import type { CSSProperties } from "react";

import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { ScopedCssVarsInput } from "../types/scoped_css_vars_input.js";

export class ScopedCssVarsView extends BaseView<ScopedCssVarsInput, CSSProperties> {
  static readonly #DENSITY_FACTORS: Readonly<
    Record<"compact" | "comfortable" | "spacious", string>
  > = { compact: "0.85", comfortable: "1", spacious: "1.2" };

  static render(input: ScopedCssVarsInput): CSSProperties;
  static render(
    tokens: CompiledTokenSet,
    activeTokens: SchemeTokenSet,
    scheme: "light" | "dark",
    reducedTransparency: boolean,
  ): CSSProperties;
  static render(
    inputOrTokens: ScopedCssVarsInput | CompiledTokenSet,
    activeTokens?: SchemeTokenSet,
    scheme?: "light" | "dark",
    reducedTransparency?: boolean,
  ): CSSProperties {
    if ("tokens" in inputOrTokens) {
      return new ScopedCssVarsView().render(inputOrTokens);
    }
    if (activeTokens === undefined || scheme === undefined || reducedTransparency === undefined) {
      throw new TypeError(
        "ScopedCssVarsView.render requires activeTokens, scheme, and reducedTransparency.",
      );
    }
    return new ScopedCssVarsView().render({
      tokens: inputOrTokens,
      activeTokens,
      scheme,
      reducedTransparency,
    });
  }

  render(input: ScopedCssVarsInput): CSSProperties {
    const { tokens, activeTokens, scheme, reducedTransparency } = input;
    const { typography, surface } = tokens.config;
    const sansFamily = typography.fontFamily.sans.join(", ");
    const displayFamily = typography.fontFamily.display.join(", ");
    const serifFamily = typography.fontFamily.serif.join(", ");
    const monoFamily = typography.fontFamily.mono.join(", ");
    const familyByRole = {
      sans: sansFamily,
      display: displayFamily,
      serif: serifFamily,
      mono: monoFamily,
    } as const;
    const bodyFamily = familyByRole[typography.roles.body];
    const headingFamily = familyByRole[typography.roles.heading];
    const uiFamily = familyByRole[typography.roles.ui];
    const quoteFamily = familyByRole[typography.roles.quote];
    const densityFactor = ScopedCssVarsView.#DENSITY_FACTORS[tokens.config.geometry.density];
    const compTokens = tokens.config.defaults.tokens;
    const vars: Record<string, string> = {
      ...MotionCssVarsView.render(tokens),
      "--vx-canvas": activeTokens.canvas,
      "--vx-surface": activeTokens.surface,
      "--vx-surface-recessed": activeTokens.surfaceRecessed,
      ...TonalFillResolver.buildCssVars(
        activeTokens,
        activeTokens.canvas,
        tokens.config.color.contrast,
      ),
      "--vx-fg": activeTokens.foreground,
      "--vx-fg-muted": activeTokens.foregroundMuted,
      "--vx-brand": activeTokens.ramps.brand.step9,
      "--vx-accent": activeTokens.ramps.accent.step9,
      "--vx-border-subtle": activeTokens.borderSubtle,
      "--vx-border-strong": activeTokens.borderStrong,
      "--vx-focus-ring": activeTokens.focusRing,
      "--vx-focus-ring-width": `${tokens.config.interaction.focusRing.width}px`,
      "--vx-focus-ring-offset": `${tokens.config.interaction.focusRing.offset}px`,
      ...FocusRingCssVarsView.render(tokens),
      "--vx-scrim": activeTokens.scrim,
      "--vx-surface-elevated": "var(--vx-surface)",
      "--vx-ink-primary": "var(--vx-fg)",
      "--vx-ink-secondary": "var(--vx-fg-muted)",
      "--vx-action-primary": activeTokens.ramps.brand.step9,
      "--vx-action-primary-hover": activeTokens.ramps.brand.step10,
      "--vx-action-primary-fg": activeTokens.ramps.brand.onSolid,
      "--vx-density-factor": densityFactor,
      "--vx-touch-target-min": `${tokens.config.geometry.touchTargetMin}px`,
      "--vx-font-sans": sansFamily,
      "--vx-font-display": displayFamily,
      "--vx-font-serif": serifFamily,
      "--vx-font-mono": monoFamily,
      "--vx-font-body": bodyFamily,
      "--vx-font-heading": headingFamily,
      "--vx-font-ui": uiFamily,
      "--vx-font-quote": quoteFamily,
      "--vx-font-base": `${typography.baseSize}px`,
      "--vx-max-font-scale": String(typography.maxFontScale),
      "--vx-glass-blur": reducedTransparency ? "0px" : `${surface.translucency.blur}px`,
      "--vx-glass-opacity": reducedTransparency ? "1" : String(surface.translucency.opacity),
      "--vx-glass-saturation": reducedTransparency ? "1" : String(surface.translucency.saturation),
      "--vx-border-width": `${surface.border.width}px`,
      "--vx-radius-md": `${tokens.radii.md}px`,
      ...(compTokens.buttonBg !== undefined ? { "--vx-comp-button-bg": compTokens.buttonBg } : {}),
      ...(compTokens.buttonRadius !== undefined
        ? { "--vx-comp-button-radius": compTokens.buttonRadius }
        : {}),
      ...(compTokens.cardBg !== undefined ? { "--vx-comp-card-bg": compTokens.cardBg } : {}),
      ...(compTokens.cardRadius !== undefined
        ? { "--vx-comp-card-radius": compTokens.cardRadius }
        : {}),
      ...(compTokens.inputBg !== undefined ? { "--vx-comp-input-bg": compTokens.inputBg } : {}),
      ...(compTokens.inputRadius !== undefined
        ? { "--vx-comp-input-radius": compTokens.inputRadius }
        : {}),
      ...(compTokens.modalRadius !== undefined
        ? { "--vx-comp-modal-radius": compTokens.modalRadius }
        : {}),
      ...(compTokens.popoverRadius !== undefined
        ? { "--vx-comp-popover-radius": compTokens.popoverRadius }
        : {}),
      ...(compTokens.toastRadius !== undefined
        ? { "--vx-comp-toast-radius": compTokens.toastRadius }
        : {}),
    };
    const base: CSSProperties = {
      colorScheme: scheme,
      // Unstyled text and native controls inside the provider (and inside portals, which reuse
      // these styles) follow the brand foreground and brand color, matching the inherited text
      // style the native provider supplies.
      color: activeTokens.foreground,
      accentColor: activeTokens.ramps.brand.step9,
      fontFamily: bodyFamily,
      fontSize: typography.baseSize,
      fontWeight: typography.weights.regular,
      fontVariantNumeric: typography.tabularNumerals ? "tabular-nums" : "normal",
      fontOpticalSizing: typography.opticalSizing ? "auto" : "none",
      ...(scheme === "dark"
        ? { WebkitFontSmoothing: "antialiased", MozOsxFontSmoothing: "grayscale" }
        : {}),
    };
    return Object.assign(base, vars);
  }
}
