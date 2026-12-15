import { useMemo } from "react";

import { useReducedMotion } from "@voloux/motion";
import { SafeAreaPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/surface";

import type { StickyHeaderProps } from "../types/sticky-header-props.js";

const STICKY_SAFE_EDGES: ReadonlyArray<"top" | "left" | "right"> = ["top", "left", "right"];
const DEFAULT_SCROLL_THRESHOLD = 8;
const MIN_SCROLL_RAMP_PX = 32;
const MAX_BLUR_PX = 14;
const COMPACT_PADDING_FACTOR = 0.78;
const MIN_COMPACT_PADDING_PX = 4;

function resolveScrollProgress(
  scrolled: boolean | undefined,
  scrollOffset: number | undefined,
  threshold: number,
): number {
  if (scrolled === true) {
    return 1;
  }
  if (scrollOffset === undefined || scrollOffset <= threshold) {
    return 0;
  }
  const rampDistance = Math.max(MIN_SCROLL_RAMP_PX, threshold * 4);
  return Math.min(1, Math.max(0, (scrollOffset - threshold) / rampDistance));
}

function resolvePadding(
  padding: number | string | undefined,
  spacing: Record<string, number>,
): number {
  if (typeof padding === "number") {
    return padding;
  }
  if (padding !== undefined) {
    const tokenVal = spacing[padding];
    if (tokenVal !== undefined) {
      return tokenVal;
    }
  }
  return spacing["3"] ?? 12;
}

export function StickyHeader(props: StickyHeaderProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();

  const threshold = props.threshold ?? DEFAULT_SCROLL_THRESHOLD;
  const scrollProgress = resolveScrollProgress(props.scrolled, props.scrollOffset, threshold);
  const isPinned = scrollProgress > 0;

  const defaultPinnedEmphasis: SurfaceEmphasis =
    config.surface.material === "liquid-glass" || config.surface.material === "frosted"
      ? "glass"
      : "soft";

  const resolvedTier: SurfaceTier = isPinned ? (props.pinnedTier ?? "floating") : "canvas";
  const resolvedEmphasis: SurfaceEmphasis = isPinned
    ? (props.pinnedEmphasis ?? defaultPinnedEmphasis)
    : "ghost";

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const resolvedPadding = resolvePadding(props.padding, tokens.spacing);
  const compactPaddingBlock = isPinned
    ? Math.max(MIN_COMPACT_PADDING_PX, Math.round(resolvedPadding * COMPACT_PADDING_FACTOR))
    : resolvedPadding;
  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";

  const headerStyle = useMemo((): PrimitiveStyle => {
    const transitionValue = reducedMotion
      ? undefined
      : [
          "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "border-bottom-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "padding-block var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
        ].join(", ");

    const blurPx = Math.round(scrollProgress * MAX_BLUR_PX);
    const saturatePct = Math.round(100 + scrollProgress * 40);
    const backdropFilter = blurPx > 0 ? `blur(${blurPx}px) saturate(${saturatePct}%)` : undefined;
    const elevationShadow =
      scrollProgress > 0
        ? `0 ${Math.round(2 + scrollProgress * 6)}px ${Math.round(8 + scrollProgress * 16)}px -4px rgba(0, 0, 0, ${(0.04 + scrollProgress * 0.08).toFixed(3)})`
        : "none";

    const base: PrimitiveStyle = {
      position: "sticky",
      top: 0,
      zIndex: config.layout.zIndex.sticky,
      width: "100%",
      boxSizing: "border-box",
      paddingBlock: compactPaddingBlock,
      paddingInline: resolvedPadding,
      borderWidth: 0,
      borderBottomWidth: 1,
      borderStyle: "solid",
      borderBottomColor: isPinned ? schemeTokens.borderSubtle : "transparent",
      boxShadow: elevationShadow,
      backdropFilter,
      transition: transitionValue,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    compactPaddingBlock,
    config.layout.zIndex.sticky,
    isPinned,
    reducedMotion,
    props.style,
    resolvedPadding,
    schemeTokens.borderSubtle,
    scrollProgress,
  ]);

  const innerContent = useSafeArea ? (
    <SafeAreaPrimitive
      edges={STICKY_SAFE_EDGES}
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
      emphasis={resolvedEmphasis}
      id={props.id}
      padding={resolvedPadding}
      radius={tokens.radii.none}
      ref={props.ref}
      role={props.role}
      style={headerStyle}
      testID={props.testId}
      tier={resolvedTier}
    >
      {innerContent}
    </SurfaceFrame>
  );
}
