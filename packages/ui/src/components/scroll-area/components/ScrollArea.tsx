import { useCallback, useEffect, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { Box, Icon, ScrollViewPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { usePullToRefresh } from "../../../hooks/use-pull-to-refresh/index.js";
import { ScrollAreaController } from "../controllers/scroll_area_controller.js";
import { ScrollAreaStyleResolver } from "../styles/scroll_area_style_resolver.js";

import type { ReactElement } from "react";

import type { ScrollAreaProps } from "../types/scroll_area_props.js";
import type { ScrollAreaState } from "../types/scroll_area_state.js";
import type { ScrollAreaStyles } from "../types/scroll_area_styles.js";
import type { ScrollMetricsInput } from "../types/scroll_metrics_input.js";
import type { ScrollPanPointerEvent } from "../types/scroll_pan_pointer_event.js";

export function ScrollArea(props: ScrollAreaProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const { onRefresh, onScrollOffsetChange, ref, refreshing } = props;

  const [state, controller] = useMvcController<ScrollAreaState, ScrollAreaController>(
    () =>
      new ScrollAreaController({
        orientation: props.orientation,
        showEdgeFades: props.showEdgeFades,
        scrollbar: props.scrollbar,
        fadeSize: props.fadeSize,
        hasOnRefresh: onRefresh !== undefined,
        dragToPan: props.dragToPan,
        defaultFadeSize: tokens.spacing["6"] ?? 24,
        configDirection: config.layout.direction,
        configScrollbar: config.layout.scrollbar,
        gesturesEnabled: config.interaction.gestures.enabled,
        onScrollOffsetChange,
      }),
    (activeController) => {
      activeController.syncOptions({
        orientation: props.orientation,
        showEdgeFades: props.showEdgeFades,
        scrollbar: props.scrollbar,
        fadeSize: props.fadeSize,
        hasOnRefresh: onRefresh !== undefined,
        dragToPan: props.dragToPan,
        defaultFadeSize: tokens.spacing["6"] ?? 24,
        configDirection: config.layout.direction,
        configScrollbar: config.layout.scrollbar,
        gesturesEnabled: config.interaction.gestures.enabled,
        onScrollOffsetChange,
      });
    },
  );

  const pullToRefresh = usePullToRefresh({
    enabled: state.canPullToRefresh,
    refreshing,
    isAtTop: () => controller.isAtTop(),
    onRefresh,
  });

  const assignViewportRef = useCallback(
    (node: unknown): void => {
      controller.setViewportNode(node);
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [controller, ref],
  );

  useEffect(() => controller.observeEdges(state.orientation), [controller, state.orientation]);

  const handleScroll = useCallback(
    (metrics: ScrollMetricsInput): void => {
      controller.handleScroll(metrics);
    },
    [controller],
  );

  const handlePointerDown = useCallback(
    (event: ScrollPanPointerEvent): void => {
      if (state.canPullToRefresh) {
        pullToRefresh.handlers.onPointerDown(event);
      }
      controller.handlePanPointerDown(event);
    },
    [controller, state.canPullToRefresh, pullToRefresh.handlers],
  );

  const handlePointerMove = useCallback(
    (event: ScrollPanPointerEvent): void => {
      if (state.canPullToRefresh) {
        pullToRefresh.handlers.onPointerMove(event);
      }
      controller.handlePanPointerMove(event);
    },
    [controller, state.canPullToRefresh, pullToRefresh.handlers],
  );

  const handlePointerUp = useCallback(
    (event: ScrollPanPointerEvent): void => {
      if (state.canPullToRefresh) {
        pullToRefresh.handlers.onPointerUp(event);
      }
      controller.handlePanPointerEnd(event);
    },
    [controller, state.canPullToRefresh, pullToRefresh.handlers],
  );

  const handlePointerCancel = useCallback(
    (event: ScrollPanPointerEvent): void => {
      if (state.canPullToRefresh) {
        pullToRefresh.handlers.onPointerCancel(event);
      }
      controller.handlePanPointerEnd(event);
    },
    [controller, state.canPullToRefresh, pullToRefresh.handlers],
  );

  const showPullHeader =
    state.canPullToRefresh && (pullToRefresh.pullDistance > 0 || refreshing === true);
  const pullHeaderHeight = refreshing === true ? 36 : Math.min(56, pullToRefresh.pullDistance);

  const styles = useMemo(
    (): ScrollAreaStyles =>
      ScrollAreaStyleResolver.resolve({
        state,
        schemeTokens,
        pullHeaderHeight,
        pullProgress: pullToRefresh.progress,
        style: props.style,
      }),
    [state, schemeTokens, pullHeaderHeight, pullToRefresh.progress, props.style],
  );

  return (
    <Box
      onLostPointerCapture={state.canDragToPan ? handlePointerCancel : undefined}
      onPointerCancel={
        state.canPullToRefresh || state.canDragToPan ? handlePointerCancel : undefined
      }
      onPointerDown={state.canPullToRefresh || state.canDragToPan ? handlePointerDown : undefined}
      onPointerMove={state.canPullToRefresh || state.canDragToPan ? handlePointerMove : undefined}
      onPointerUp={state.canPullToRefresh || state.canDragToPan ? handlePointerUp : undefined}
      style={styles.wrapperStyle}
      swipeDirections={state.canPullToRefresh ? pullToRefresh.swipeDirections : undefined}
      testId={props.testId}
    >
      {showPullHeader ? (
        <Box
          ariaLive="polite"
          style={styles.pullHeaderStyle}
          testId={props.testId !== undefined ? `${props.testId}-pull-indicator` : undefined}
        >
          <Box style={styles.pullIconWrapperStyle}>
            <Icon
              color={
                pullToRefresh.isReady || refreshing === true
                  ? schemeTokens.ramps.brand.step9
                  : schemeTokens.foregroundMuted
              }
              name={refreshing === true ? "arrow-clockwise" : "chevron-down"}
              size="md"
            />
          </Box>
        </Box>
      ) : null}
      <ScrollViewPrimitive
        ariaLabel={props.ariaLabel}
        contentStyle={props.contentStyle}
        horizontal={state.orientation === "horizontal"}
        id={props.id}
        onScroll={handleScroll}
        ref={assignViewportRef}
        role={props.role}
        scrollbar={state.resolvedScrollbar}
        showScrollIndicator={state.resolvedScrollbar !== "hidden"}
        style={styles.viewportStyle}
        testId={props.testId !== undefined ? `${props.testId}-viewport` : undefined}
      >
        {props.children}
      </ScrollViewPrimitive>
    </Box>
  );
}
