import { emitMotionCssVars } from "@voloux/ui/tokens";

import type { CSSProperties } from "react";

import type { VolouxContextValue } from "../types/voloux-context-value.js";

export function buildScopedCssVars(
  tokens: VolouxContextValue["tokens"],
  activeTokens: VolouxContextValue["activeTokens"],
  scheme: "light" | "dark",
  reducedTransparency: boolean,
): CSSProperties {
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
  const vars: Record<string, string> = {
    ...emitMotionCssVars(tokens),
    "--vx-canvas": activeTokens.canvas,
    "--vx-surface": activeTokens.surface,
    "--vx-surface-recessed": activeTokens.surfaceRecessed,
    "--vx-fg": activeTokens.foreground,
    "--vx-fg-muted": activeTokens.foregroundMuted,
    "--vx-brand": activeTokens.ramps.brand.step9,
    "--vx-accent": activeTokens.ramps.accent.step9,
    "--vx-border-subtle": activeTokens.borderSubtle,
    "--vx-border-strong": activeTokens.borderStrong,
    "--vx-focus-ring": activeTokens.focusRing,
    "--vx-focus-ring-width": `${tokens.config.interaction.focusRing.width}px`,
    "--vx-focus-ring-offset": `${tokens.config.interaction.focusRing.offset}px`,
    "--vx-scrim": activeTokens.scrim,
    "--vx-font-sans": sansFamily,
    "--vx-font-display": displayFamily,
    "--vx-font-serif": serifFamily,
    "--vx-font-mono": monoFamily,
    "--vx-font-body": bodyFamily,
    "--vx-font-heading": headingFamily,
    "--vx-font-ui": uiFamily,
    "--vx-font-base": `${typography.baseSize}px`,
    "--vx-max-font-scale": String(typography.maxFontScale),
    "--vx-glass-blur": reducedTransparency ? "0px" : `${surface.translucency.blur}px`,
    "--vx-glass-opacity": reducedTransparency ? "1" : String(surface.translucency.opacity),
    "--vx-glass-saturation": reducedTransparency ? "1" : String(surface.translucency.saturation),
    "--vx-border-width": `${surface.border.width}px`,
    "--vx-radius-md": `${tokens.radii.md}px`,
  };
  const base: CSSProperties = {
    colorScheme: scheme,
    // Unstyled text and native controls inside the provider (and inside portals, which reuse these
    // styles) follow the brand foreground and brand color, matching the inherited text style the
    // native provider supplies.
    color: activeTokens.foreground,
    accentColor: activeTokens.ramps.brand.step9,
    fontFamily: bodyFamily,
    fontSize: typography.baseSize,
    fontVariantNumeric: typography.tabularNumerals ? "tabular-nums" : "normal",
    fontOpticalSizing: typography.opticalSizing ? "auto" : "none",
    ...(scheme === "dark"
      ? { WebkitFontSmoothing: "antialiased", MozOsxFontSmoothing: "grayscale" }
      : {}),
  };
  return Object.assign(base, vars);
}
