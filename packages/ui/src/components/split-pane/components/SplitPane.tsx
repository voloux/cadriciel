import { useCallback, useMemo } from "react";

import { useMvcController, isBrowserShortcut } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { DomInteractionController } from "../../../shared/index.js";
import { SplitPaneController } from "../controllers/split_pane_controller.js";
import { SplitPaneStyleResolver } from "../styles/split_pane_style_resolver.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { SplitPaneKeyEvent } from "../types/split_pane_key_event.js";
import type { SplitPanePointerEvent } from "../types/split_pane_pointer_event.js";
import type { SplitPaneProps } from "../types/split_pane_props.js";
import type { SplitPaneState } from "../types/split_pane_state.js";
import type { SplitPaneStyles } from "../types/split_pane_styles.js";

export function SplitPane(props: SplitPaneProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const { ref } = props;

  const [state, controller] = useMvcController<SplitPaneState, SplitPaneController>(
    () =>
      new SplitPaneController({
        orientation: props.orientation,
        initialRatio: props.initialRatio,
        ratio: props.ratio,
        minRatio: props.minRatio,
        maxRatio: props.maxRatio,
        step: props.step,
        collapsible: props.collapsible,
        onRatioChange: props.onRatioChange,
        resizingEnabled: config.interaction.resizing.enabled,
        doubleClickWindowMs: config.interaction.gestures.doubleTapWindowMs,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (activeController) => {
      activeController.syncOptions({
        orientation: props.orientation,
        initialRatio: props.initialRatio,
        ratio: props.ratio,
        minRatio: props.minRatio,
        maxRatio: props.maxRatio,
        step: props.step,
        collapsible: props.collapsible,
        onRatioChange: props.onRatioChange,
        resizingEnabled: config.interaction.resizing.enabled,
        doubleClickWindowMs: config.interaction.gestures.doubleTapWindowMs,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const assignRootRef = useCallback(
    (node: unknown): void => {
      controller.setRootElement(node);
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [controller, ref],
  );

  const handleMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.measureFromRect(rect);
    },
    [controller],
  );

  const snapPointsPx = useMemo(
    () =>
      props.snapRatios !== undefined
        ? props.snapRatios.map((ratioVal) => ratioVal * state.effectiveSpan)
        : undefined,
    [state.effectiveSpan, props.snapRatios],
  );

  const resizeHandle = useResizeHandle({
    orientation: state.orientation,
    size: state.currentRatio * state.effectiveSpan,
    defaultSize: state.defaultRatio * state.effectiveSpan,
    minSize: state.minRatio * state.effectiveSpan,
    maxSize: state.maxRatio * state.effectiveSpan,
    step: state.step * state.effectiveSpan,
    snapPoints: snapPointsPx,
    formatHud: (sizePx) => `${String(Math.round((sizePx / state.effectiveSpan) * 100))}%`,
    onSizeChange: (nextSizePx) => {
      controller.updateFromSizePx(nextSizePx);
    },
  });

  const handleKeyDown = useCallback(
    (event: SplitPaneKeyEvent): void => {
      // A key shows the ring of a separator that a press has focused.
      if (shouldShowFocusRing()) {
        controller.setFocused(true);
      }
      if (event.key === "Enter" && state.collapsible) {
        event.preventDefault();
        controller.toggleCollapse(() => {
          tactile.trigger("snap");
        });
        return;
      }
      const isPlainKey = !isBrowserShortcut(event);
      if (event.key === "Home" && isPlainKey) {
        event.preventDefault();
        controller.updateRatio(state.collapsible ? 0 : state.minRatio);
        tactile.trigger("snap");
        return;
      }
      if (event.key === "End" && isPlainKey) {
        event.preventDefault();
        controller.updateRatio(state.maxRatio);
        tactile.trigger("snap");
        return;
      }
      resizeHandle.handlers.onKeyDown(event);
    },
    [
      controller,
      shouldShowFocusRing,
      state.collapsible,
      state.maxRatio,
      state.minRatio,
      resizeHandle.handlers,
      tactile,
    ],
  );

  const handlePointerDown = useCallback(
    (event: SplitPanePointerEvent): void => {
      if (event.button !== undefined && event.button !== 0) {
        // Secondary buttons open the context menu; they must not start a resize.
        return;
      }
      event.preventDefault();
      // Browsers leave the focus where it is then. A finger moves it with a tap only, because the
      // on-screen keyboard closes with it.
      if (event.pointerType !== "touch") {
        DomInteractionController.focusDomElement(event.currentTarget, { preventScroll: true });
      }
      controller.measureRootElement();
      resizeHandle.handlers.onPointerDown(event);
    },
    [controller, resizeHandle.handlers],
  );

  const handleClick = useCallback(
    (event: Pick<SplitPanePointerEvent, "currentTarget">): void => {
      DomInteractionController.focusDomElement(event.currentTarget, { preventScroll: true });
      controller.handleClick(Date.now(), () => {
        resizeHandle.handlers.onDoubleClick();
      });
    },
    [controller, resizeHandle.handlers],
  );

  const handleFocus = useCallback((): void => {
    controller.setFocused(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.setFocused(false);
  }, [controller]);

  const handlePointerEnter = useCallback((): void => {
    controller.setHovered(true);
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.setHovered(false);
  }, [controller]);

  const styles = useMemo(
    (): SplitPaneStyles =>
      SplitPaneStyleResolver.resolve({
        state,
        tokens,
        config,
        schemeTokens,
        dragging: resizeHandle.isResizing,
        hitWidthPx: resizeHandle.hitWidthPx,
        style: props.style,
      }),
    [
      state,
      tokens,
      config,
      schemeTokens,
      resizeHandle.isResizing,
      resizeHandle.hitWidthPx,
      props.style,
    ],
  );

  return (
    <MeasuredView
      id={props.id}
      onMeasure={handleMeasure}
      ref={assignRootRef}
      style={styles.rootStyle}
      testId={props.testId}
    >
      <Box
        style={styles.primaryStyle}
        testId={props.testId !== undefined ? `${props.testId}-primary` : undefined}
      >
        {props.primary}
      </Box>

      <Box
        ariaLabel={props.handleLabel ?? "Resize panels"}
        ariaOrientation={state.isHorizontal ? "vertical" : "horizontal"}
        ariaValueMax={Math.round(state.maxRatio * 100)}
        ariaValueMin={state.collapsible ? 0 : Math.round(state.minRatio * 100)}
        ariaValueNow={Math.round(state.currentRatio * 100)}
        onBlur={handleBlur}
        onClick={handleClick}
        onDoubleClick={resizeHandle.handlers.onDoubleClick}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        onLostPointerCapture={resizeHandle.handlers.onLostPointerCapture}
        onPointerCancel={resizeHandle.handlers.onPointerCancel}
        onPointerDown={handlePointerDown}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerMove={resizeHandle.handlers.onPointerMove}
        onPointerUp={resizeHandle.handlers.onPointerUp}
        role="separator"
        style={styles.handleStyle}
        tabIndex={state.handleInteractive ? 0 : undefined}
        testId={props.testId !== undefined ? `${props.testId}-handle` : undefined}
      >
        <Box ariaHidden style={styles.hairlineStyle} />
        <Box ariaHidden style={styles.gripStyle} />
        {resizeHandle.showHud ? (
          <SurfaceFrame
            emphasis="solid"
            radius={tokens.radii.sm}
            style={styles.hudFrameStyle}
            testID={props.testId !== undefined ? `${props.testId}-hud` : undefined}
            tier="floating"
            tone="neutral"
          >
            <TextPrimitive as="span" style={styles.hudTextStyle}>
              {resizeHandle.hudLabel}
            </TextPrimitive>
          </SurfaceFrame>
        ) : null}
      </Box>

      <Box
        style={styles.secondaryStyle}
        testId={props.testId !== undefined ? `${props.testId}-secondary` : undefined}
      >
        {props.secondary}
      </Box>
    </MeasuredView>
  );
}
