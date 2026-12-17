import { useCallback, useEffect, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, SafeAreaPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { StickyHeaderController } from "../controllers/sticky_header_controller.js";
import { StickyHeaderStyleResolver } from "../styles/sticky_header_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StickyHeaderProps } from "../types/sticky_header_props.js";
import type { StickyHeaderState } from "../types/sticky_header_state.js";

export function StickyHeader(props: StickyHeaderProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();

  const [state, controller] = useMvcController<StickyHeaderState, StickyHeaderController>(
    () =>
      new StickyHeaderController({
        scrolled: props.scrolled,
        scrollOffset: props.scrollOffset,
        threshold: props.threshold,
        hideOnScroll: props.hideOnScroll,
        safeArea: props.safeArea,
        pinnedEmphasis: props.pinnedEmphasis,
        pinnedTier: props.pinnedTier,
        padding: props.padding,
        spacing: tokens.spacing,
        configMaterial: config.surface.material,
        configSafeArea: config.layout.safeArea,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (activeController) => {
      activeController.syncOptions({
        scrolled: props.scrolled,
        scrollOffset: props.scrollOffset,
        threshold: props.threshold,
        hideOnScroll: props.hideOnScroll,
        safeArea: props.safeArea,
        pinnedEmphasis: props.pinnedEmphasis,
        pinnedTier: props.pinnedTier,
        padding: props.padding,
        spacing: tokens.spacing,
        configMaterial: config.surface.material,
        configSafeArea: config.layout.safeArea,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  useEffect(
    () =>
      controller.attachWindowScroll(state.hideOnScroll, state.hasControlledOffset, state.threshold),
    [controller, state.hideOnScroll, state.hasControlledOffset, state.threshold],
  );

  // A header that slid away still holds its controls in the tab order; bring it back as
  // soon as focus lands inside so keyboard users never focus something off-screen.
  const revealForFocus = useCallback((): void => {
    controller.revealForFocus();
  }, [controller]);

  const doubleTap = useDoubleTap({
    onDoubleTap: () => {
      tactile.trigger("impactLight");
      controller.scrollToTop(state.reducedMotion);
    },
  });

  const headerStyle = useMemo(
    (): PrimitiveStyle =>
      StickyHeaderStyleResolver.resolve({
        config,
        schemeTokens,
        scrollProgress: state.scrollProgress,
        isHidden: state.isHidden,
        reducedMotion: state.reducedMotion,
        resolvedPadding: state.resolvedPadding,
        style: props.style,
      }),
    [
      config,
      schemeTokens,
      state.scrollProgress,
      state.isHidden,
      state.reducedMotion,
      state.resolvedPadding,
      props.style,
    ],
  );

  const innerContent = state.useSafeArea ? (
    <SafeAreaPrimitive
      edges={StickyHeaderController.SAFE_EDGES}
      testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
    >
      {props.children}
    </SafeAreaPrimitive>
  ) : (
    props.children
  );

  return (
    <SurfaceFrame
      as={props.as ?? "header"}
      emphasis={state.resolvedEmphasis}
      id={props.id}
      radius={tokens.radii.none}
      ref={props.ref}
      role={props.role}
      style={headerStyle}
      testID={props.testId}
      tier={state.resolvedTier}
    >
      <Box
        onClick={(event) => {
          // Two quick presses on a header control are two presses, not "scroll to top".
          if (!StickyHeaderController.isNestedInteractiveEvent(event)) {
            doubleTap.handleTap(event);
          }
        }}
        onFocus={state.hideOnScroll ? revealForFocus : undefined}
        style={{ width: "100%" }}
      >
        {innerContent}
      </Box>
    </SurfaceFrame>
  );
}
