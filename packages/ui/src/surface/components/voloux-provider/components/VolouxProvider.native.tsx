import { useCallback, useContext, useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";

import {
  InheritedTextStyleContext,
  LiveAnnouncerController,
  NativeFlowContext,
  NativeFlowResolver,
  NativeOverlayContext,
  NativeOverlayController,
  NativeOverlayOutlet,
  NativeViewportContext,
  useMvcController,
} from "@voloux/ui/core";
import { VolouxI18nProvider } from "@voloux/ui/i18n";
import { MotionConfigContext, useReducedMotion } from "@voloux/ui/motion";

import { ConcentricRadiusContext } from "../../../context/concentric_radius_context.js";
import { LiveAnnouncerContext } from "../../../context/live_announcer_context.js";
import { SurfaceBackdropContext } from "../../../context/surface_backdrop_context.js";
import { VolouxContext } from "../../../context/voloux_context.js";
import { SurfaceContentController } from "../../../controllers/surface_content_controller.js";
import { usePrefersContrast } from "../../../hooks/use-prefers-contrast/index.native.js";
import { useProviderTheme } from "../../../hooks/use-provider-theme/index.js";
import { useReducedTransparency } from "../../../hooks/use-reduced-transparency/index.native.js";
import { useResolvedDirection } from "../../../hooks/use-resolved-direction/index.native.js";
import { useSystemScheme } from "../../../hooks/use-system-scheme/index.native.js";
import { NativeFillResolver } from "../../../utils/native_fill_resolver.js";
import { LiveAnnouncerRegion } from "../../live-announcer-region/components/LiveAnnouncerRegion.native.js";
import { VolouxProviderController } from "../controllers/voloux_provider_controller.js";

import type { ReactElement } from "react";

import type { MotionConfigContextValue } from "@voloux/ui/motion";

import type { VolouxContextValue } from "../../../types/voloux_context_value.js";
import type { VolouxProviderProps } from "../types/voloux_provider_props.js";
import type { VolouxProviderState } from "../types/voloux_provider_state.js";

export function VolouxProvider(props: VolouxProviderProps): ReactElement {
  const parentCtx = SurfaceContentController.resolvePageContext(useContext(VolouxContext));
  const systemScheme = useSystemScheme();
  const systemReducedTransparency = useReducedTransparency();
  const systemReducedMotion = useReducedMotion({ systemOnly: true });
  const prefersContrastMore = usePrefersContrast();
  const [providerState, providerController] = useMvcController<
    VolouxProviderState,
    VolouxProviderController
  >(() => new VolouxProviderController());

  const theme = useProviderTheme(props.config, parentCtx, prefersContrastMore);
  const {
    sourceConfig,
    config: resolvedConfig,
    tokens,
  } = useMemo(() => NativeFillResolver.resolveTheme(theme), [theme]);

  const scheme = VolouxProviderController.resolveScheme(
    providerState,
    props.scheme,
    resolvedConfig.color.scheme,
    systemScheme,
  );
  const activeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedTransparency = props.reducedTransparency ?? systemReducedTransparency;
  const direction = useResolvedDirection(resolvedConfig.layout.direction);
  const announcerController = LiveAnnouncerController.getShared();
  // oxlint-disable-next-line react/hook-use-state -- Controller instance is initialized once per mount and never replaced.
  const [ownOverlays] = useState(() => new NativeOverlayController());
  const parentOverlays = useContext(NativeOverlayContext);

  const { scheme: propScheme } = props;
  const setScheme = useCallback(
    (nextScheme: "system" | "light" | "dark"): void => {
      providerController.setSchemeOverride(propScheme, nextScheme);
    },
    [providerController, propScheme],
  );

  const contextValue = useMemo<VolouxContextValue>(
    () => ({
      config: resolvedConfig,
      sourceConfig,
      tokens,
      scheme,
      activeTokens,
      reducedTransparency,
      direction,
      prefersContrastMore,
      setScheme,
    }),
    [
      resolvedConfig,
      sourceConfig,
      tokens,
      scheme,
      activeTokens,
      reducedTransparency,
      direction,
      prefersContrastMore,
      setScheme,
    ],
  );

  const motionContextValue = useMemo<MotionConfigContextValue>(
    () => VolouxProviderController.buildMotionContextValue(resolvedConfig, systemReducedMotion),
    [resolvedConfig, systemReducedMotion],
  );

  const rootTextStyle = useMemo(
    () => SurfaceContentController.resolvePageTextStyle({ config: resolvedConfig, activeTokens }),
    [activeTokens, resolvedConfig],
  );

  const { width, height } = useWindowDimensions();
  const viewport = useMemo(() => ({ width, height }), [width, height]);

  // Views follow the language of the device unless they are told otherwise.
  const rootViewStyle = useMemo(
    () => (parentCtx === null ? { flex: 1, direction } : { direction }),
    [direction, parentCtx],
  );

  const flow = NativeFlowResolver.redirect(useContext(NativeFlowContext), direction);
  const innerContent = (
    <View style={rootViewStyle} testID={props.testID}>
      {parentCtx === null ? <LiveAnnouncerRegion controller={announcerController} /> : null}
      <NativeFlowContext value={flow}>{props.children}</NativeFlowContext>
      {parentOverlays === null ? <NativeOverlayOutlet controller={ownOverlays} /> : null}
    </View>
  );

  const wrappedI18n =
    props.locale !== undefined || props.messages !== undefined ? (
      <VolouxI18nProvider locale={props.locale} messages={props.messages}>
        {innerContent}
      </VolouxI18nProvider>
    ) : (
      innerContent
    );

  return (
    <VolouxContext value={contextValue}>
      <LiveAnnouncerContext value={announcerController}>
        <MotionConfigContext value={motionContextValue}>
          <ConcentricRadiusContext value={null}>
            <SurfaceBackdropContext value={null}>
              <InheritedTextStyleContext value={rootTextStyle}>
                <NativeViewportContext value={viewport}>
                  <NativeOverlayContext value={parentOverlays ?? ownOverlays}>
                    {wrappedI18n}
                  </NativeOverlayContext>
                </NativeViewportContext>
              </InheritedTextStyleContext>
            </SurfaceBackdropContext>
          </ConcentricRadiusContext>
        </MotionConfigContext>
      </LiveAnnouncerContext>
    </VolouxContext>
  );
}
