import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, SafeAreaPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { isNestedInteractiveEvent } from "../../card/utils/is-nested-interactive-event.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";

import type { StickyHeaderProps } from "../types/sticky-header-props.js";

const STICKY_SAFE_EDGES: ReadonlyArray<"top" | "left" | "right"> = ["top", "left", "right"];
const DEFAULT_SCROLL_THRESHOLD = 8;
const MIN_SCROLL_RAMP_PX = 32;
const HEADROOM_DELTA_PX = 6;

interface HeadroomState {
  readonly lastOffset: number;
  readonly hidden: boolean;
}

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
  const tactile = useTactileFeedback();

  const threshold = props.threshold ?? DEFAULT_SCROLL_THRESHOLD;
  const hideOnScroll = props.hideOnScroll === true;
  const scrollProgress = resolveScrollProgress(props.scrolled, props.scrollOffset, threshold);
  const isPinned = scrollProgress > 0;

  const [controlledHeadroom, setControlledHeadroom] = useState<HeadroomState>({
    lastOffset: props.scrollOffset ?? 0,
    hidden: false,
  });
  const [windowHidden, setWindowHidden] = useState(false);
  const lastWindowScrollYRef = useRef(0);

  if (
    hideOnScroll &&
    props.scrollOffset !== undefined &&
    props.scrollOffset !== controlledHeadroom.lastOffset
  ) {
    const delta = props.scrollOffset - controlledHeadroom.lastOffset;
    let nextHidden = controlledHeadroom.hidden;
    if (props.scrollOffset <= threshold) {
      nextHidden = false;
    } else if (delta >= HEADROOM_DELTA_PX) {
      nextHidden = true;
    } else if (delta <= -HEADROOM_DELTA_PX) {
      nextHidden = false;
    }
    setControlledHeadroom({ lastOffset: props.scrollOffset, hidden: nextHidden });
  }

  useEffect(() => {
    if (!hideOnScroll || props.scrollOffset !== undefined) {
      return undefined;
    }
    if (typeof globalThis.addEventListener !== "function") {
      return undefined;
    }

    lastWindowScrollYRef.current = typeof globalThis.scrollY === "number" ? globalThis.scrollY : 0;

    const handleWindowScroll = (): void => {
      const currentY = typeof globalThis.scrollY === "number" ? globalThis.scrollY : 0;
      const delta = currentY - lastWindowScrollYRef.current;
      lastWindowScrollYRef.current = currentY;
      if (currentY <= threshold) {
        setWindowHidden(false);
      } else if (delta >= HEADROOM_DELTA_PX) {
        setWindowHidden(true);
      } else if (delta <= -HEADROOM_DELTA_PX) {
        setWindowHidden(false);
      }
    };

    globalThis.addEventListener("scroll", handleWindowScroll, { passive: true });
    return (): void => {
      globalThis.removeEventListener("scroll", handleWindowScroll);
    };
  }, [hideOnScroll, props.scrollOffset, threshold]);

  const isHidden =
    hideOnScroll && (props.scrollOffset !== undefined ? controlledHeadroom.hidden : windowHidden);

  // A header that slid away still holds its controls in the tab order; bring it back as
  // soon as focus lands inside so keyboard users never focus something off-screen.
  const revealForFocus = useCallback((): void => {
    setWindowHidden(false);
    setControlledHeadroom((previous) =>
      previous.hidden ? { lastOffset: previous.lastOffset, hidden: false } : previous,
    );
  }, []);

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
  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";

  const doubleTap = useDoubleTap({
    onDoubleTap: () => {
      tactile.trigger("impactLight");
      if (typeof globalThis.scrollTo === "function") {
        globalThis.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
      }
    },
  });

  const headerStyle = useMemo((): PrimitiveStyle => {
    const transitionValue = reducedMotion
      ? undefined
      : [
          "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "border-bottom-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "transform var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
        ].join(", ");

    const borderOklch = parseColorToOklch(schemeTokens.borderSubtle);

    const base: PrimitiveStyle = {
      position: "sticky",
      top: 0,
      zIndex: config.layout.zIndex.sticky,
      width: "100%",
      boxSizing: "border-box",
      paddingBlock: resolvedPadding,
      paddingInline: resolvedPadding,
      borderBottomWidth: config.surface.border.width,
      borderBottomStyle: "solid",
      borderBottomColor:
        scrollProgress > 0 ? formatColorWithAlpha(borderOklch, scrollProgress) : "transparent",
      // Flat at rest. Once pinned the surface recipe supplies the elevation for the pinned
      // tier, so the header follows `surface.elevation` like every other raised surface.
      ...(scrollProgress > 0 ? {} : { boxShadow: "none" }),
      transform: isHidden ? "translate3d(0, -100%, 0)" : "translate3d(0, 0, 0)",
      transition: transitionValue,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    config.layout.zIndex.sticky,
    config.surface.border.width,
    isHidden,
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
      radius={tokens.radii.none}
      ref={props.ref}
      role={props.role}
      style={headerStyle}
      testID={props.testId}
      tier={resolvedTier}
    >
      <Box
        onClick={(event) => {
          // Two quick presses on a header control are two presses, not "scroll to top".
          if (!isNestedInteractiveEvent(event)) {
            doubleTap.handleTap(event);
          }
        }}
        onFocus={hideOnScroll ? revealForFocus : undefined}
        style={{ width: "100%" }}
      >
        {innerContent}
      </Box>
    </SurfaceFrame>
  );
}
