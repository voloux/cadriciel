import { useCallback, useContext, useMemo, useState } from "react";

import { MotionConfigContext } from "@voloux/motion";
import { compileTokens, emitMotionCssVars, emitRuntimeCss, emitWebCss } from "@voloux/tokens";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { VolouxContext } from "../context/voloux-context.js";
import { useReducedTransparency } from "../hooks/use-reduced-transparency.web.js";
import { useSystemScheme } from "../hooks/use-system-scheme.web.js";
import { resolveProviderConfig } from "../utils/resolve-provider-config.js";

import type { CSSProperties, ReactElement } from "react";

import type { MotionConfigContextValue } from "@voloux/motion";

import type { VolouxContextValue } from "../types/voloux-context-value.js";
import type { VolouxProviderProps } from "../types/voloux-provider-props.js";

const RUNTIME_CSS = [
  emitRuntimeCss(),
  '[data-vx-tilting="true"] { transition: transform 40ms linear, background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard), backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard) !important; }',
  "@media (prefers-reduced-motion: reduce) { [data-vx-preset] *, [data-vx-preset] *::before, [data-vx-preset] *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }",
].join("\n");

interface SchemeOverrideState {
  readonly propScheme: VolouxProviderProps["scheme"];
  readonly value: "system" | "light" | "dark";
}

function buildScopedCssVars(
  tokens: VolouxContextValue["tokens"],
  activeTokens: VolouxContextValue["activeTokens"],
  scheme: "light" | "dark",
  reducedTransparency: boolean,
): CSSProperties {
  const { typography, surface } = tokens.config;
  const sansFamily = typography.fontFamily.sans.join(", ");
  const vars: Record<string, string> = {
    ...emitMotionCssVars(tokens),
    "--vx-canvas": activeTokens.canvas,
    "--vx-fg": activeTokens.foreground,
    "--vx-fg-muted": activeTokens.foregroundMuted,
    "--vx-brand": activeTokens.ramps.brand.step9,
    "--vx-accent": activeTokens.ramps.accent.step9,
    "--vx-border-subtle": activeTokens.borderSubtle,
    "--vx-border-strong": activeTokens.borderStrong,
    "--vx-focus-ring": activeTokens.focusRing,
    "--vx-scrim": activeTokens.scrim,
    "--vx-font-sans": sansFamily,
    "--vx-font-display": typography.fontFamily.display.join(", "),
    "--vx-font-serif": typography.fontFamily.serif.join(", "),
    "--vx-font-mono": typography.fontFamily.mono.join(", "),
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
    fontFamily: sansFamily,
    fontSize: typography.baseSize,
    fontVariantNumeric: typography.tabularNumerals ? "tabular-nums" : "normal",
    fontOpticalSizing: typography.opticalSizing ? "auto" : "none",
  };
  return Object.assign(base, vars);
}

export function VolouxProvider(props: VolouxProviderProps): ReactElement {
  const parentCtx = useContext(VolouxContext);
  const systemScheme = useSystemScheme();
  const systemReducedTransparency = useReducedTransparency();
  const [schemeOverride, setSchemeOverride] = useState<SchemeOverrideState | null>(null);

  const resolvedConfig = useMemo(
    () => resolveProviderConfig(props.config, parentCtx !== null ? parentCtx.config : null),
    [props.config, parentCtx],
  );

  const tokens = useMemo(() => compileTokens(resolvedConfig), [resolvedConfig]);

  const activeOverride =
    schemeOverride !== null && schemeOverride.propScheme === props.scheme
      ? schemeOverride.value
      : null;
  const requestedScheme = activeOverride ?? props.scheme ?? resolvedConfig.color.scheme;
  const scheme: "light" | "dark" = requestedScheme === "system" ? systemScheme : requestedScheme;
  const activeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedTransparency = props.reducedTransparency ?? systemReducedTransparency;

  const { scheme: propScheme } = props;
  const setScheme = useCallback(
    (nextScheme: "system" | "light" | "dark"): void => {
      setSchemeOverride({ propScheme, value: nextScheme });
    },
    [propScheme],
  );

  const contextValue = useMemo<VolouxContextValue>(
    () => ({
      config: resolvedConfig,
      tokens,
      scheme,
      activeTokens,
      reducedTransparency,
      setScheme,
    }),
    [resolvedConfig, tokens, scheme, activeTokens, reducedTransparency, setScheme],
  );

  const motionContextValue = useMemo<MotionConfigContextValue>(
    () => ({
      profile: resolvedConfig.motion.profile,
      durationScale: resolvedConfig.motion.durationScale,
      reducedMotion: resolvedConfig.motion.reducedMotion,
      springs: resolvedConfig.motion.springs,
      easing: resolvedConfig.motion.easing,
      layoutTransitions: resolvedConfig.motion.layoutTransitions,
    }),
    [
      resolvedConfig.motion.profile,
      resolvedConfig.motion.durationScale,
      resolvedConfig.motion.reducedMotion,
      resolvedConfig.motion.springs,
      resolvedConfig.motion.easing,
      resolvedConfig.motion.layoutTransitions,
    ],
  );

  const scopedStyle = useMemo(
    () => buildScopedCssVars(tokens, activeTokens, scheme, reducedTransparency),
    [tokens, activeTokens, scheme, reducedTransparency],
  );

  const globalCss = useMemo(
    () => (props.injectGlobalCss === true ? emitWebCss(tokens) : null),
    [props.injectGlobalCss, tokens],
  );

  const dir =
    resolvedConfig.layout.direction === "auto" ? undefined : resolvedConfig.layout.direction;

  return (
    <VolouxContext value={contextValue}>
      <MotionConfigContext value={motionContextValue}>
        <ConcentricRadiusContext value={null}>
          <div
            className={props.className}
            data-testid={props.testID}
            data-vx-preset={resolvedConfig.preset}
            data-vx-scheme={scheme}
            data-vx-scrollbar={resolvedConfig.layout.scrollbar}
            dir={dir}
            style={scopedStyle}
          >
            <style data-vx-runtime="true">{RUNTIME_CSS}</style>
            {globalCss !== null ? <style data-vx-tokens="true">{globalCss}</style> : null}
            {props.children}
          </div>
        </ConcentricRadiusContext>
      </MotionConfigContext>
    </VolouxContext>
  );
}
