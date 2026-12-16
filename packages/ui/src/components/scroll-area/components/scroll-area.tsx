import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Box, Icon, ScrollViewPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { computeScrollEdgeState } from "../utils/compute-scroll-edge-state.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ScrollAreaProps } from "../types/scroll-area-props.js";
import type { ScrollEdgeState } from "../types/scroll-edge-state.js";

const INITIAL_EDGE_STATE: ScrollEdgeState = {
  verticalStart: false,
  verticalEnd: false,
  horizontalStart: false,
  horizontalEnd: false,
};

interface ScrollViewportNode {
  scrollLeft: number;
  scrollTop: number;
  readonly scrollWidth: number;
  readonly scrollHeight: number;
  readonly clientWidth: number;
  readonly clientHeight: number;
}

interface PanPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly button?: number | undefined;
  readonly buttons?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?: unknown;
}

interface PanSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly startScrollLeft: number;
  readonly startScrollTop: number;
  active: boolean;
}

/** Pointer travel before a press turns into a pan, so plain clicks reach nested controls. */
const PAN_ACTIVATION_DISTANCE_PX = 4;

function isSameEdgeState(a: ScrollEdgeState, b: ScrollEdgeState): boolean {
  return (
    a.verticalStart === b.verticalStart &&
    a.verticalEnd === b.verticalEnd &&
    a.horizontalStart === b.horizontalStart &&
    a.horizontalEnd === b.horizontalEnd
  );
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
  const schemeTokens = tokens[scheme];
  const isRtl = config.layout.direction === "rtl";

  const orientation = props.orientation ?? "vertical";
  const showEdgeFades = props.showEdgeFades !== false;
  const resolvedScrollbar = props.scrollbar ?? config.layout.scrollbar;
  const fadeSize = props.fadeSize ?? tokens.spacing["6"] ?? 24;
  const showVerticalFades = showEdgeFades && (orientation === "vertical" || orientation === "both");
  const showHorizontalFades =
    showEdgeFades && (orientation === "horizontal" || orientation === "both");
  const canPullToRefresh =
    props.onRefresh !== undefined && (orientation === "vertical" || orientation === "both");
  const canDragToPan = props.dragToPan === true && config.interaction.gestures.enabled;

  const [edgeState, setEdgeState] = useState<ScrollEdgeState>(INITIAL_EDGE_STATE);
  const [isPanning, setIsPanning] = useState(false);
  const viewportElementRef = useRef<ScrollViewportNode | null>(null);
  const panSessionRef = useRef<PanSession | null>(null);

  const { onRefresh, onScrollOffsetChange, ref, refreshing } = props;

  const pullToRefresh = usePullToRefresh({
    enabled: canPullToRefresh,
    refreshing,
    isAtTop: () => (viewportElementRef.current?.scrollTop ?? 0) <= 0,
    onRefresh,
  });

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
      setEdgeState((previous) => (isSameEdgeState(previous, next) ? previous : next));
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
      // Keep the previous object when no edge flipped: scroll events must not re-render.
      const next = computeScrollEdgeState(metrics, orientation);
      setEdgeState((previous) => (isSameEdgeState(previous, next) ? previous : next));
      if (onScrollOffsetChange !== undefined) {
        onScrollOffsetChange({ x: metrics.offsetX, y: metrics.offsetY });
      }
    },
    [orientation, onScrollOffsetChange],
  );

  const handlePointerDown = useCallback(
    (event: PanPointerEvent): void => {
      if (canPullToRefresh) {
        pullToRefresh.handlers.onPointerDown(event);
      }
      // Touch already pans natively. For mouse / pen the pointer is only captured once the
      // press has travelled: capturing on press would swallow clicks on nested controls.
      if (
        canDragToPan &&
        viewportElementRef.current !== null &&
        event.pointerType !== "touch" &&
        (event.button ?? 0) === 0
      ) {
        panSessionRef.current = {
          pointerId: event.pointerId ?? 0,
          startX: event.clientX,
          startY: event.clientY,
          startScrollLeft: viewportElementRef.current.scrollLeft,
          startScrollTop: viewportElementRef.current.scrollTop,
          active: false,
        };
      }
    },
    [canDragToPan, canPullToRefresh, pullToRefresh.handlers],
  );

  const handlePointerMove = useCallback(
    (event: PanPointerEvent): void => {
      if (canPullToRefresh) {
        pullToRefresh.handlers.onPointerMove(event);
      }
      const session = panSessionRef.current;
      const viewport = viewportElementRef.current;
      if (session?.pointerId === (event.pointerId ?? 0) && viewport !== null) {
        if (!session.active && event.buttons === 0) {
          // The press ended outside the area; a later hover must not start panning.
          panSessionRef.current = null;
          return;
        }
        if (!session.active) {
          const travelled = Math.hypot(
            event.clientX - session.startX,
            event.clientY - session.startY,
          );
          if (travelled < PAN_ACTIVATION_DISTANCE_PX) {
            return;
          }
          session.active = true;
          safeSetPointerCapture(event.currentTarget, session.pointerId);
          setIsPanning(true);
        }
        if (orientation === "horizontal" || orientation === "both") {
          viewport.scrollLeft = session.startScrollLeft - (event.clientX - session.startX);
        }
        if (orientation === "vertical" || orientation === "both") {
          viewport.scrollTop = session.startScrollTop - (event.clientY - session.startY);
        }
      }
    },
    [canPullToRefresh, orientation, pullToRefresh.handlers],
  );

  const handlePointerUp = useCallback(
    (event: PanPointerEvent): void => {
      if (canPullToRefresh) {
        pullToRefresh.handlers.onPointerUp(event);
      }
      const session = panSessionRef.current;
      if (session?.pointerId === (event.pointerId ?? 0)) {
        panSessionRef.current = null;
        safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
        setIsPanning(false);
      }
    },
    [canPullToRefresh, pullToRefresh.handlers],
  );

  const handlePointerCancel = useCallback(
    (event: PanPointerEvent): void => {
      if (canPullToRefresh) {
        pullToRefresh.handlers.onPointerCancel(event);
      }
      const session = panSessionRef.current;
      if (session?.pointerId === (event.pointerId ?? 0)) {
        panSessionRef.current = null;
        safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
        setIsPanning(false);
      }
    },
    [canPullToRefresh, pullToRefresh.handlers],
  );

  const wrapperStyle = useMemo((): PrimitiveStyle => {
    let cursor: PrimitiveStyle["cursor"];
    if (canDragToPan) {
      cursor = isPanning ? "grabbing" : "grab";
    }
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      ...(cursor !== undefined ? { cursor } : {}),
      ...(isPanning ? { userSelect: "none" } : {}),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [canDragToPan, isPanning, props.style]);

  const viewportStyle = useMemo((): PrimitiveStyle => {
    const overflowX = orientation === "horizontal" || orientation === "both" ? "auto" : "hidden";
    const overflowY = orientation === "vertical" || orientation === "both" ? "auto" : "hidden";
    const masks: string[] = [];

    if (showVerticalFades && (edgeState.verticalStart || edgeState.verticalEnd)) {
      const topStop = edgeState.verticalStart ? "transparent 0px" : "black 0px";
      const topSolid = edgeState.verticalStart ? `black ${String(fadeSize)}px` : "black 0px";
      const bottomSolid = edgeState.verticalEnd
        ? `black calc(100% - ${String(fadeSize)}px)`
        : "black 100%";
      const bottomStop = edgeState.verticalEnd ? "transparent 100%" : "black 100%";
      masks.push(
        `linear-gradient(to bottom, ${topStop}, ${topSolid}, ${bottomSolid}, ${bottomStop})`,
      );
    }

    if (showHorizontalFades && (edgeState.horizontalStart || edgeState.horizontalEnd)) {
      const direction = isRtl ? "left" : "right";
      const startStop = edgeState.horizontalStart ? "transparent 0px" : "black 0px";
      const startSolid = edgeState.horizontalStart ? `black ${String(fadeSize)}px` : "black 0px";
      const endSolid = edgeState.horizontalEnd
        ? `black calc(100% - ${String(fadeSize)}px)`
        : "black 100%";
      const endStop = edgeState.horizontalEnd ? "transparent 100%" : "black 100%";
      masks.push(
        `linear-gradient(to ${direction}, ${startStop}, ${startSolid}, ${endSolid}, ${endStop})`,
      );
    }

    if (masks.length === 0) {
      return { width: "100%", height: "100%", overflowX, overflowY };
    }

    const maskImage = masks.join(", ");
    return {
      width: "100%",
      height: "100%",
      overflowX,
      overflowY,
      maskImage,
      WebkitMaskImage: maskImage,
      maskComposite: masks.length > 1 ? "intersect" : undefined,
      WebkitMaskComposite: masks.length > 1 ? "source-in" : undefined,
    };
  }, [
    orientation,
    showVerticalFades,
    showHorizontalFades,
    edgeState.verticalStart,
    edgeState.verticalEnd,
    edgeState.horizontalStart,
    edgeState.horizontalEnd,
    fadeSize,
    isRtl,
  ]);

  const showPullHeader =
    canPullToRefresh && (pullToRefresh.pullDistance > 0 || refreshing === true);
  const pullHeaderHeight = refreshing === true ? 36 : Math.min(56, pullToRefresh.pullDistance);

  return (
    <Box
      onLostPointerCapture={canDragToPan ? handlePointerCancel : undefined}
      onPointerCancel={canPullToRefresh || canDragToPan ? handlePointerCancel : undefined}
      onPointerDown={canPullToRefresh || canDragToPan ? handlePointerDown : undefined}
      onPointerMove={canPullToRefresh || canDragToPan ? handlePointerMove : undefined}
      onPointerUp={canPullToRefresh || canDragToPan ? handlePointerUp : undefined}
      style={wrapperStyle}
      testId={props.testId}
    >
      {showPullHeader ? (
        <Box
          ariaLive="polite"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            height: pullHeaderHeight,
            overflow: "hidden",
            color: schemeTokens.foregroundMuted,
          }}
          testId={props.testId !== undefined ? `${props.testId}-pull-indicator` : undefined}
        >
          <Box
            style={{
              display: "inline-flex",
              transform: `rotate(${String(Math.round(pullToRefresh.progress * 180))}deg)`,
            }}
          >
            <Icon
              color={
                pullToRefresh.isReady || refreshing === true
                  ? schemeTokens.ramps.brand.step9
                  : schemeTokens.foregroundMuted
              }
              name={refreshing === true ? "arrow-clockwise" : "chevron-down"}
              size={16}
            />
          </Box>
        </Box>
      ) : null}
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
    </Box>
  );
}
