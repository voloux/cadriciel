import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useAnimationPaused, useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import {
  BackdropColorResolver,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FittedWidthStyleResolver, trimEllipsis } from "../../../shared/index.js";
import { SkeletonController } from "../controllers/skeleton_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SkeletonProps } from "../types/skeleton_props.js";
import type { SkeletonState } from "../types/skeleton_state.js";

export function Skeleton(props: SkeletonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const variant = props.variant ?? "rect";
  const isLoaded = props.loaded === true;
  const isHidden = props.ariaHidden ?? true;

  const [state] = useMvcController<SkeletonState, SkeletonController>(
    () =>
      new SkeletonController({
        variant,
        lines: props.lines,
        loaded: isLoaded,
        ariaHidden: isHidden,
      }),
    (instance) => {
      instance.syncOptions({ variant, lines: props.lines, loaded: isLoaded, ariaHidden: isHidden });
    },
  );

  const { direction } = useVolouxContext();
  const rootRef = useRef<unknown>(null);
  const animationPaused = useAnimationPaused(rootRef, config.motion.pauseOffscreenAnimations);
  const isRtl = direction === "rtl";
  const fillColor = TonalFillResolver.resolve(schemeTokens);
  // The sweep is a brighter band: the surface itself on light themes, a stronger fill on dark ones.
  const shimmerHighlight =
    scheme === "dark"
      ? TonalFillResolver.resolve(schemeTokens, "strong")
      : BackdropColorResolver.resolve(schemeTokens);
  const shimmerStyle: PrimitiveStyle = useMemo(
    () =>
      isMotionReduced
        ? { backgroundColor: fillColor, pointerEvents: "none" }
        : {
            backgroundColor: fillColor,
            backgroundImage: `linear-gradient(${isRtl ? "270deg" : "90deg"}, ${fillColor} 25%, ${shimmerHighlight} 50%, ${fillColor} 75%)`,
            backgroundSize: "200% 100%",
            transformOrigin: isRtl ? "right center" : "left center",
            animation: "vx-shimmer 1.5s var(--vx-motion-ease-standard) infinite",
            animationPlayState: animationPaused ? "paused" : "running",
            pointerEvents: "none",
          },
    [animationPaused, isMotionReduced, isRtl, fillColor, shimmerHighlight],
  );

  const lineDescriptors = useMemo(
    () => SkeletonController.buildLineDescriptors(state.lineCount, props.width),
    [state.lineCount, props.width],
  );

  const shapeRadius = state.variant === "circle" ? tokens.radii.full : tokens.radii.sm;

  const shapeStyle: PrimitiveStyle = useMemo(() => {
    const defaultWidth = state.variant === "circle" ? 40 : "100%";
    const defaultHeight = state.variant === "circle" ? 40 : 20;

    const base: PrimitiveStyle = {
      display: "block",
      ...FittedWidthStyleResolver.resolveGiven(props.width ?? defaultWidth),
      height: props.height ?? defaultHeight,
      borderRadius: shapeRadius,
      ...shimmerStyle,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [state.variant, props.width, props.height, shapeRadius, shimmerStyle, props.style]);

  if (state.loaded) {
    return (
      <Box
        id={props.id}
        style={{
          ...props.style,
          animation: isMotionReduced
            ? undefined
            : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={props.testId}
      >
        {props.children}
      </Box>
    );
  }

  // An exposed placeholder is an empty div to assistive tech unless it says what it stands for.
  const exposedRole = state.isHidden ? undefined : "status";
  const exposedLabel = state.isHidden ? undefined : trimEllipsis(messages.loading);
  const exposedBusy = state.isHidden ? undefined : true;

  if (state.variant === "text") {
    return (
      <Box
        ariaBusy={exposedBusy}
        ariaHidden={state.isHidden}
        ariaLabel={exposedLabel}
        id={props.id}
        ref={rootRef}
        role={exposedRole}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["2"] ?? 8,
          ...FittedWidthStyleResolver.resolveGiven(props.width ?? "100%"),
          pointerEvents: "none",
          ...props.style,
        }}
        testId={props.testId}
      >
        {lineDescriptors.map((row, index) => (
          <Box
            key={row.key}
            style={{
              display: "block",
              // A single line has the width that its box already has.
              width: lineDescriptors.length === 1 ? "100%" : row.width,
              height: props.height ?? 14,
              borderRadius: tokens.radii.xs,
              ...shimmerStyle,
              animationDelay:
                !isMotionReduced && index > 0 ? `${String(index * 100)}ms` : undefined,
            }}
          />
        ))}
      </Box>
    );
  }

  return (
    <Box
      ariaBusy={exposedBusy}
      ariaHidden={state.isHidden}
      ariaLabel={exposedLabel}
      id={props.id}
      ref={rootRef}
      role={exposedRole}
      style={shapeStyle}
      testId={props.testId}
    />
  );
}
