import { useCallback, useContext, useMemo, useState } from "react";

import { MotionConfigContext } from "@voloux/ui/motion";
import { compileTokens, emitRuntimeCss, emitWebCss } from "@voloux/ui/tokens";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { VolouxContext } from "../context/voloux-context.js";
import { useReducedTransparency } from "../hooks/use-reduced-transparency.web.js";
import { useSystemScheme } from "../hooks/use-system-scheme.web.js";
import { buildScopedCssVars } from "../utils/build-scoped-css-vars.js";
import { resolveProviderConfig } from "../utils/resolve-provider-config.js";

import type { ReactElement } from "react";

import type { MotionConfigContextValue } from "@voloux/ui/motion";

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
