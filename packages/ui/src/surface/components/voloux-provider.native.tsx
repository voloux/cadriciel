import { useCallback, useContext, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { MotionConfigContext, useReducedMotion } from "@voloux/ui/motion";
import { compileTokens } from "@voloux/ui/tokens";

import { ConcentricRadiusContext } from "../context/concentric-radius-context.js";
import { InheritedTextStyleContext } from "../context/inherited-text-style-context.js";
import { VolouxContext } from "../context/voloux-context.js";
import { useReducedTransparency } from "../hooks/use-reduced-transparency.native.js";
import { useSystemScheme } from "../hooks/use-system-scheme.native.js";
import { resolveProviderConfig } from "../utils/resolve-provider-config.js";

import type { ReactElement } from "react";

import type { MotionConfigContextValue } from "@voloux/ui/motion";

import type { InheritedTextStyle } from "../types/inherited-text-style.js";
import type { VolouxContextValue } from "../types/voloux-context-value.js";
import type { VolouxProviderProps } from "../types/voloux-provider-props.js";

interface SchemeOverrideState {
  readonly propScheme: VolouxProviderProps["scheme"];
  readonly value: "system" | "light" | "dark";
}

const styles = StyleSheet.create({ root: { flex: 1 } });

export function VolouxProvider(props: VolouxProviderProps): ReactElement {
  const parentCtx = useContext(VolouxContext);
  const systemScheme = useSystemScheme();
  const systemReducedTransparency = useReducedTransparency();
  const systemReducedMotion = useReducedMotion();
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
      systemReducedMotion,
    }),
    [
      resolvedConfig.motion.profile,
      resolvedConfig.motion.durationScale,
      resolvedConfig.motion.reducedMotion,
      resolvedConfig.motion.springs,
      resolvedConfig.motion.easing,
      resolvedConfig.motion.layoutTransitions,
      systemReducedMotion,
    ],
  );

  const rootTextStyle = useMemo<InheritedTextStyle>(
    () => ({ color: activeTokens.foreground, fontSize: resolvedConfig.typography.baseSize }),
    [activeTokens.foreground, resolvedConfig.typography.baseSize],
  );

  return (
    <VolouxContext value={contextValue}>
      <MotionConfigContext value={motionContextValue}>
        <ConcentricRadiusContext value={null}>
          <InheritedTextStyleContext value={rootTextStyle}>
            <View style={parentCtx === null ? styles.root : undefined} testID={props.testID}>
              {props.children}
            </View>
          </InheritedTextStyleContext>
        </ConcentricRadiusContext>
      </MotionConfigContext>
    </VolouxContext>
  );
}
