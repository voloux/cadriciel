import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  InputModalityController,
  LiveAnnouncerController,
  useMvcController,
} from "@voloux/ui/core";
import { VolouxI18nProvider } from "@voloux/ui/i18n";
import { MotionConfigContext } from "@voloux/ui/motion";
import { WebCssView } from "@voloux/ui/tokens";

import { ConcentricRadiusContext } from "../../../context/concentric_radius_context.js";
import { LiveAnnouncerContext } from "../../../context/live_announcer_context.js";
import { SurfaceBackdropContext } from "../../../context/surface_backdrop_context.js";
import { VolouxContext } from "../../../context/voloux_context.js";
import { SurfaceContentController } from "../../../controllers/surface_content_controller.js";
import { ThemeController } from "../../../controllers/theme_controller.js";
import { usePrefersContrast } from "../../../hooks/use-prefers-contrast/index.electron.js";
import { useProviderTheme } from "../../../hooks/use-provider-theme/index.js";
import { useResolvedDirection } from "../../../hooks/use-resolved-direction/index.electron.js";
import { ScopedCssVarsView } from "../../../views/scoped_css_vars_view.js";
import { LiveAnnouncerRegion } from "../../live-announcer-region/components/LiveAnnouncerRegion.electron.js";
import { VolouxProviderController } from "../controllers/voloux_provider_controller.js";

import type { ReactElement } from "react";

import type { RuntimePlatformState } from "@voloux/ui/core";
import type { MotionConfigContextValue } from "@voloux/ui/motion";

import type { VolouxContextValue } from "../../../types/voloux_context_value.js";
import type { VolouxProviderProps } from "../types/voloux_provider_props.js";
import type { VolouxProviderState } from "../types/voloux_provider_state.js";

export function VolouxProvider(props: VolouxProviderProps): ReactElement {
  const parentCtx = SurfaceContentController.resolvePageContext(useContext(VolouxContext));
  const parentAdapter = useContext(ElectronAdapterContext);
  const effectiveAdapter = props.electronAdapter ?? parentAdapter;
  const prefersContrastMore = usePrefersContrast();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const previousSchemeRef = useRef<"light" | "dark" | null>(null);

  const [platformState, electronBridge] = useMvcController<
    RuntimePlatformState,
    ElectronBridgeController
  >(
    () => new ElectronBridgeController(effectiveAdapter, props.styleNonce),
    (bridge) => {
      bridge.syncAdapter(effectiveAdapter, props.styleNonce);
    },
  );
  const [providerState, providerController] = useMvcController<
    VolouxProviderState,
    VolouxProviderController
  >(() => new VolouxProviderController());

  const subscribeScheme = useCallback(
    (callback: () => void): (() => void) => {
      const unsubscribeNative = electronBridge.subscribeNativeTheme(callback);
      const unsubscribeMedia = ThemeController.subscribeSystemScheme(callback);
      return (): void => {
        unsubscribeNative();
        unsubscribeMedia();
      };
    },
    [electronBridge],
  );

  const getSchemeSnapshot = useCallback((): "light" | "dark" => {
    const nativeDark = electronBridge.getNativeDarkMode();
    if (nativeDark !== null) {
      return nativeDark ? "dark" : "light";
    }
    return ThemeController.getSystemSchemeSnapshot();
  }, [electronBridge]);

  const systemScheme = useSyncExternalStore(
    subscribeScheme,
    getSchemeSnapshot,
    ThemeController.getSystemSchemeServerSnapshot,
  );

  const subscribeTransparency = useCallback(
    (callback: () => void): (() => void) => {
      const unsubscribeNative = electronBridge.subscribeNativeTheme(callback);
      const unsubscribeMedia = ThemeController.subscribeReducedTransparency(callback);
      return (): void => {
        unsubscribeNative();
        unsubscribeMedia();
      };
    },
    [electronBridge],
  );

  const getTransparencySnapshot = useCallback((): boolean => {
    const nativeValue = electronBridge.getNativeReducedTransparency();
    if (nativeValue !== null) {
      return nativeValue;
    }
    return ThemeController.getReducedTransparencySnapshot();
  }, [electronBridge]);

  const systemReducedTransparency = useSyncExternalStore(
    subscribeTransparency,
    getTransparencySnapshot,
    ThemeController.getReducedTransparencyServerSnapshot,
  );

  const {
    sourceConfig,
    config: resolvedConfig,
    tokens,
  } = useProviderTheme(props.config, parentCtx, prefersContrastMore);

  const scheme = VolouxProviderController.resolveScheme(
    providerState,
    props.scheme,
    resolvedConfig.color.scheme,
    systemScheme,
  );
  const activeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedTransparency = props.reducedTransparency ?? systemReducedTransparency;
  const direction = useResolvedDirection(resolvedConfig.layout.direction);
  const windowFocused = platformState.isWindowFocused;
  const announcerController = LiveAnnouncerController.getShared();

  useEffect(() => {
    if (parentCtx !== null) {
      return undefined;
    }
    return InputModalityController.attach();
  }, [parentCtx]);

  useLayoutEffect(() => {
    const prev = previousSchemeRef.current;
    previousSchemeRef.current = scheme;
    if (prev === null || prev === scheme || !resolvedConfig.motion.atomicThemeSwitch) {
      return undefined;
    }
    const root = rootRef.current;
    if (root === null) {
      return undefined;
    }
    root.dataset.vxThemeSwitching = "true";
    if (typeof globalThis.requestAnimationFrame === "function") {
      let innerRaf = 0;
      const outerRaf = globalThis.requestAnimationFrame(() => {
        innerRaf = globalThis.requestAnimationFrame(() => {
          delete root.dataset.vxThemeSwitching;
        });
      });
      return (): void => {
        globalThis.cancelAnimationFrame(outerRaf);
        if (innerRaf !== 0) {
          globalThis.cancelAnimationFrame(innerRaf);
        }
        delete root.dataset.vxThemeSwitching;
      };
    }
    const timer = setTimeout(() => {
      delete root.dataset.vxThemeSwitching;
    }, 0);
    return (): void => {
      clearTimeout(timer);
      delete root.dataset.vxThemeSwitching;
    };
  }, [resolvedConfig.motion.atomicThemeSwitch, scheme]);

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
    () => VolouxProviderController.buildMotionContextValue(resolvedConfig),
    [resolvedConfig],
  );

  const scopedStyle = useMemo(
    () => ScopedCssVarsView.render({ tokens, activeTokens, scheme, reducedTransparency }),
    [tokens, activeTokens, scheme, reducedTransparency],
  );

  const globalCss = useMemo(
    () => (props.injectGlobalCss === true ? WebCssView.render(tokens) : null),
    [props.injectGlobalCss, tokens],
  );

  const dir =
    resolvedConfig.layout.direction === "auto" ? undefined : resolvedConfig.layout.direction;

  const innerContent = (
    <div
      className={props.className}
      data-testid={props.testID}
      data-vx-contrast={resolvedConfig.color.contrast}
      data-vx-density={resolvedConfig.geometry.density}
      data-vx-platform="electron"
      data-vx-preset={resolvedConfig.preset}
      data-vx-scheme={scheme}
      data-vx-scrollbar={resolvedConfig.layout.scrollbar}
      data-vx-window-focused={windowFocused ? "true" : "false"}
      dir={dir}
      ref={rootRef}
      style={scopedStyle}
    >
      {/* The runtime rules are global selectors, so only the root-most provider emits them. */}
      {parentCtx === null ? (
        <style data-vx-runtime="true" nonce={props.styleNonce}>
          {VolouxProviderController.getRuntimeCss(resolvedConfig.layout.cssLayer)}
        </style>
      ) : null}
      {globalCss !== null ? (
        <style data-vx-tokens="true" nonce={props.styleNonce}>
          {globalCss}
        </style>
      ) : null}
      {parentCtx === null ? <LiveAnnouncerRegion controller={announcerController} /> : null}
      {props.children}
    </div>
  );

  const wrappedI18n =
    props.locale !== undefined || props.messages !== undefined ? (
      <VolouxI18nProvider locale={props.locale} messages={props.messages}>
        {innerContent}
      </VolouxI18nProvider>
    ) : (
      innerContent
    );

  const content = (
    <VolouxContext value={contextValue}>
      <LiveAnnouncerContext value={announcerController}>
        <MotionConfigContext value={motionContextValue}>
          <ConcentricRadiusContext value={null}>
            <SurfaceBackdropContext value={null}>{wrappedI18n}</SurfaceBackdropContext>
          </ConcentricRadiusContext>
        </MotionConfigContext>
      </LiveAnnouncerContext>
    </VolouxContext>
  );

  if (props.electronAdapter !== undefined) {
    return <ElectronAdapterContext value={props.electronAdapter}>{content}</ElectronAdapterContext>;
  }
  return content;
}
