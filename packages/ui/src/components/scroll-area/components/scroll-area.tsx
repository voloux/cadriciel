import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, ScrollViewPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";
import { formatColorWithAlpha, parseColorToOklch } from "@voloux/tokens";

import { computeScrollEdgeState } from "../utils/compute-scroll-edge-state.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ScrollAreaProps } from "../types/scroll-area-props.js";
import type { ScrollEdgeState } from "../types/scroll-edge-state.js";

const INITIAL_EDGE_STATE: ScrollEdgeState = {
  verticalStart: false,
  verticalEnd: false,
  horizontalStart: false,
  horizontalEnd: false,
};

interface ScrollViewportNode {
  readonly scrollLeft: number;
  readonly scrollTop: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
  readonly clientWidth: number;
  readonly clientHeight: number;
}

function isScrollViewportNode(node: unknown): node is ScrollViewportNode {
  return (
    node !== null &&
    typeof node === "object" &&
    "scrollLeft" in node &&
    typeof node.scrollLeft === "number" &&
    "scrollTop" in node &&
    typeof node.scrollTop === "number" &&
    "scrollWidth" in node &&
    typeof node.scrollWidth === "number" &&
    "scrollHeight" in node &&
    typeof node.scrollHeight === "number" &&
    "clientWidth" in node &&
    typeof node.clientWidth === "number" &&
    "clientHeight" in node &&
    typeof node.clientHeight === "number"
  );
}

function getRaf(): ((callback: () => void) => number) | undefined {
  if (
    "requestAnimationFrame" in globalThis &&
    typeof globalThis.requestAnimationFrame === "function"
  ) {
    return globalThis.requestAnimationFrame.bind(globalThis);
  }
  return undefined;
}

function getCancelRaf(): ((id: number) => void) | undefined {
  if (
    "cancelAnimationFrame" in globalThis &&
    typeof globalThis.cancelAnimationFrame === "function"
  ) {
    return globalThis.cancelAnimationFrame.bind(globalThis);
  }
  return undefined;
}

export function ScrollArea(props: ScrollAreaProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = config.motion.reducedMotion === "instant" || systemReducedMotion;
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const orientation = props.orientation ?? "vertical";
  const showEdgeFades = props.showEdgeFades !== false;
  const resolvedScrollbar = props.scrollbar ?? config.layout.scrollbar;
  const fadeSize = props.fadeSize ?? tokens.spacing["6"] ?? 24;
  const fadeTransition = reducedMotion
    ? undefined
    : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)";
  const showVerticalFades = showEdgeFades && (orientation === "vertical" || orientation === "both");
  const showHorizontalFades =
    showEdgeFades && (orientation === "horizontal" || orientation === "both");

  const [edgeState, setEdgeState] = useState<ScrollEdgeState>(INITIAL_EDGE_STATE);
  const viewportElementRef = useRef<ScrollViewportNode | null>(null);

  const { onScrollOffsetChange, ref } = props;

  const assignViewportRef = useCallback(
    (node: unknown): void => {
      viewportElementRef.current = isScrollViewportNode(node) ? node : null;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  useEffect(() => {
    const element = viewportElementRef.current;
    if (element === null) {
      return undefined;
    }

    const measureEdges = (): void => {
      const next = computeScrollEdgeState(
        {
          offsetX: element.scrollLeft,
          offsetY: element.scrollTop,
          contentWidth: element.scrollWidth,
          contentHeight: element.scrollHeight,
          viewportWidth: element.clientWidth,
          viewportHeight: element.clientHeight,
        },
        orientation,
      );
      setEdgeState((previous) => {
        if (
          previous.verticalStart === next.verticalStart &&
          previous.verticalEnd === next.verticalEnd &&
          previous.horizontalStart === next.horizontalStart &&
          previous.horizontalEnd === next.horizontalEnd
        ) {
          return previous;
        }
        return next;
      });
    };

    const raf = getRaf();
    const cancelRaf = getCancelRaf();
    const frameId = raf !== undefined ? raf(measureEdges) : undefined;
    if (frameId === undefined) {
      queueMicrotask(measureEdges);
    }

    const ResizeObserverCtor =
      "ResizeObserver" in globalThis && typeof globalThis.ResizeObserver === "function"
        ? globalThis.ResizeObserver
        : undefined;

    if (ResizeObserverCtor !== undefined && element instanceof Element) {
      const observer = new ResizeObserverCtor(measureEdges);
      observer.observe(element);
      return (): void => {
        if (frameId !== undefined && cancelRaf !== undefined) {
          cancelRaf(frameId);
        }
        observer.disconnect();
      };
    }

    return (): void => {
      if (frameId !== undefined && cancelRaf !== undefined) {
        cancelRaf(frameId);
      }
    };
  }, [orientation]);

  const handleScroll = useCallback(
    (metrics: {
      readonly offsetX: number;
      readonly offsetY: number;
      readonly contentWidth: number;
      readonly contentHeight: number;
      readonly viewportWidth: number;
      readonly viewportHeight: number;
    }): void => {
      setEdgeState(computeScrollEdgeState(metrics, orientation));
      if (onScrollOffsetChange !== undefined) {
        onScrollOffsetChange({ x: metrics.offsetX, y: metrics.offsetY });
      }
    },
    [orientation, onScrollOffsetChange],
  );

  const fadeColors = useMemo(() => {
    const canvasOklch = parseColorToOklch(schemeTokens.canvas);
    return {
      solid: formatColorWithAlpha(canvasOklch, 1),
      transparent: formatColorWithAlpha(canvasOklch, 0),
    };
  }, [schemeTokens.canvas]);

  const wrapperStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = { position: "relative", overflow: "hidden" };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const viewportStyle = useMemo((): PrimitiveStyle => {
    const overflowX = orientation === "horizontal" || orientation === "both" ? "auto" : "hidden";
    const overflowY = orientation === "vertical" || orientation === "both" ? "auto" : "hidden";
    return { width: "100%", height: "100%", overflowX, overflowY };
  }, [orientation]);

  return (
    <Box style={wrapperStyle} testId={props.testId}>
      <ScrollViewPrimitive
        ariaLabel={props.ariaLabel}
        contentStyle={props.contentStyle}
        horizontal={orientation === "horizontal"}
        id={props.id}
        onScroll={handleScroll}
        ref={assignViewportRef}
        role={props.role}
        scrollbar={resolvedScrollbar}
        showScrollIndicator={resolvedScrollbar !== "hidden"}
        style={viewportStyle}
        testId={props.testId !== undefined ? `${props.testId}-viewport` : undefined}
      >
        {props.children}
      </ScrollViewPrimitive>

      {showVerticalFades ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: fadeSize,
            pointerEvents: "none",
            opacity: edgeState.verticalStart ? 1 : 0,
            transition: fadeTransition,
            backgroundImage: `linear-gradient(to bottom, ${fadeColors.solid}, ${fadeColors.transparent})`,
          }}
          testId={props.testId !== undefined ? `${props.testId}-fade-top` : undefined}
        />
      ) : null}

      {showVerticalFades ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: fadeSize,
            pointerEvents: "none",
            opacity: edgeState.verticalEnd ? 1 : 0,
            transition: fadeTransition,
            backgroundImage: `linear-gradient(to top, ${fadeColors.solid}, ${fadeColors.transparent})`,
          }}
          testId={props.testId !== undefined ? `${props.testId}-fade-bottom` : undefined}
        />
      ) : null}

      {showHorizontalFades ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: fadeSize,
            pointerEvents: "none",
            opacity: edgeState.horizontalStart ? 1 : 0,
            transition: fadeTransition,
            backgroundImage: `linear-gradient(to right, ${fadeColors.solid}, ${fadeColors.transparent})`,
          }}
          testId={props.testId !== undefined ? `${props.testId}-fade-left` : undefined}
        />
      ) : null}

      {showHorizontalFades ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            right: 0,
            width: fadeSize,
            pointerEvents: "none",
            opacity: edgeState.horizontalEnd ? 1 : 0,
            transition: fadeTransition,
            backgroundImage: `linear-gradient(to left, ${fadeColors.solid}, ${fadeColors.transparent})`,
          }}
          testId={props.testId !== undefined ? `${props.testId}-fade-right` : undefined}
        />
      ) : null}
    </Box>
  );
}
