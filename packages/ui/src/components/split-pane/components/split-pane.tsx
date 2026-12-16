import { useCallback, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { clampSplitRatio } from "../utils/clamp-split-ratio.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SplitPaneProps } from "../types/split-pane-props.js";

const FALLBACK_CONTAINER_SPAN = 1000;

interface MeasurableNode {
  readonly getBoundingClientRect: () => { readonly width: number; readonly height: number };
}

function isMeasurableNode(node: unknown): node is MeasurableNode {
  return (
    node !== null &&
    typeof node === "object" &&
    "getBoundingClientRect" in node &&
    typeof node.getBoundingClientRect === "function"
  );
}

export function SplitPane(props: SplitPaneProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const orientation = props.orientation ?? "horizontal";
  const isHorizontal = orientation === "horizontal";
  const minRatio = props.minRatio ?? 0.15;
  const maxRatio = props.maxRatio ?? 0.85;
  const step = props.step ?? 0.05;
  const collapsible = props.collapsible === true;
  const defaultRatio = clampSplitRatio(props.initialRatio ?? 0.5, minRatio, maxRatio);

  const [internalRatio, setInternalRatio] = useState<number>(defaultRatio);
  const [focused, setFocused] = useState<boolean>(false);
  const [hovered, setHovered] = useState<boolean>(false);
  const [containerSpan, setContainerSpan] = useState<number>(FALLBACK_CONTAINER_SPAN);
  const lastExpandedRatioRef = useRef<number>(defaultRatio);
  const lastClickTimeRef = useRef<number>(0);
  const rootElementRef = useRef<MeasurableNode | null>(null);

  const { ref } = props;
  const assignRootRef = useCallback(
    (node: unknown): void => {
      rootElementRef.current = isMeasurableNode(node) ? node : null;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const resizingEnabled = config.interaction.resizing.enabled;
  // With resizing switched off the handle is a plain divider unless Enter can still collapse.
  const handleInteractive = resizingEnabled || collapsible;
  const doubleClickWindowMs = config.interaction.gestures.doubleTapWindowMs;

  const currentRatio = props.ratio ?? internalRatio;
  const { onRatioChange } = props;

  const updateRatio = useCallback(
    (nextRatio: number): void => {
      if (props.ratio === undefined) {
        setInternalRatio(nextRatio);
      }
      if (nextRatio > 0) {
        lastExpandedRatioRef.current = nextRatio;
      }
      if (onRatioChange !== undefined) {
        onRatioChange(nextRatio);
      }
    },
    [props.ratio, onRatioChange],
  );

  const handleMeasure = useCallback(
    (rect: BoundingRect): void => {
      const span = isHorizontal ? rect.width : rect.height;
      if (span > 0) {
        setContainerSpan(span);
      }
    },
    [isHorizontal],
  );

  const effectiveSpan = containerSpan > 0 ? containerSpan : FALLBACK_CONTAINER_SPAN;
  const snapPointsPx = useMemo(
    () =>
      props.snapRatios !== undefined
        ? props.snapRatios.map((ratioVal) => ratioVal * effectiveSpan)
        : undefined,
    [effectiveSpan, props.snapRatios],
  );

  const resizeHandle = useResizeHandle({
    orientation,
    size: currentRatio * effectiveSpan,
    defaultSize: defaultRatio * effectiveSpan,
    minSize: minRatio * effectiveSpan,
    maxSize: maxRatio * effectiveSpan,
    step: step * effectiveSpan,
    snapPoints: snapPointsPx,
    formatHud: (sizePx) => `${String(Math.round((sizePx / effectiveSpan) * 100))}%`,
    onSizeChange: (nextSizePx) => {
      updateRatio(clampSplitRatio(nextSizePx / effectiveSpan, minRatio, maxRatio));
    },
  });

  const dragging = resizeHandle.isResizing;

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly shiftKey?: boolean | undefined;
      readonly altKey?: boolean | undefined;
      readonly preventDefault: () => void;
    }): void => {
      if (event.key === "Enter" && collapsible) {
        event.preventDefault();
        tactile.trigger("snap");
        if (currentRatio === 0) {
          updateRatio(clampSplitRatio(lastExpandedRatioRef.current, minRatio, maxRatio));
        } else {
          lastExpandedRatioRef.current = currentRatio;
          updateRatio(0);
        }
        return;
      }
      resizeHandle.handlers.onKeyDown(event);
    },
    [collapsible, currentRatio, maxRatio, minRatio, resizeHandle.handlers, tactile, updateRatio],
  );

  const handlePointerDown = useCallback(
    (event: {
      readonly clientX: number;
      readonly clientY: number;
      readonly button?: number | undefined;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
      readonly preventDefault: () => void;
    }): void => {
      if (event.button !== undefined && event.button !== 0) {
        // Secondary buttons open the context menu; they must not start a resize.
        return;
      }
      event.preventDefault();
      if (rootElementRef.current !== null) {
        const rect = rootElementRef.current.getBoundingClientRect();
        const span = isHorizontal ? rect.width : rect.height;
        if (span > 0) {
          setContainerSpan(span);
        }
      }
      resizeHandle.handlers.onPointerDown(event);
    },
    [isHorizontal, resizeHandle.handlers],
  );

  const handleClick = useCallback((): void => {
    const now = Date.now();
    if (now - lastClickTimeRef.current <= doubleClickWindowMs) {
      lastClickTimeRef.current = 0;
      resizeHandle.handlers.onDoubleClick();
      return;
    }
    lastClickTimeRef.current = now;
  }, [doubleClickWindowMs, resizeHandle.handlers]);

  const handleFocus = useCallback((): void => {
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const handlePointerEnter = useCallback((): void => {
    setHovered(true);
  }, []);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const rootStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: isHorizontal ? "row" : "column",
      width: "100%",
      height: "100%",
      overflow: "hidden",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isHorizontal, props.style]);

  const primaryPercent = `${Math.round(currentRatio * 10_000) / 100}%`;
  const secondaryPercent = `${Math.round((1 - currentRatio) * 10_000) / 100}%`;
  const handleThickness = Math.max(tokens.spacing["2"] ?? 8, resizeHandle.hitWidthPx);
  const paneTransition =
    !dragging && !reducedMotion && config.motion.layoutTransitions
      ? "flex-basis var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;
  const isCollapsed = currentRatio <= 0;

  const primaryStyle = useMemo((): PrimitiveStyle => {
    // A collapsed pane has no width but its content would stay in the tab order and the
    // accessibility tree; hide it once the collapse transition has run.
    let transition = paneTransition;
    if (paneTransition !== undefined && isCollapsed) {
      transition = `${paneTransition}, visibility 0s linear var(--vx-motion-duration-base)`;
    }
    return {
      flexBasis: primaryPercent,
      flexGrow: 0,
      flexShrink: 0,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      visibility: isCollapsed ? "hidden" : undefined,
      transition,
    };
  }, [primaryPercent, paneTransition, isCollapsed]);

  const secondaryStyle = useMemo(
    (): PrimitiveStyle => ({
      flexBasis: secondaryPercent,
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      minHeight: 0,
      overflow: "hidden",
      transition: paneTransition,
    }),
    [secondaryPercent, paneTransition],
  );

  const isActive = dragging || focused || hovered;

  const handleStyle = useMemo((): PrimitiveStyle => {
    const transitionValue = reducedMotion
      ? undefined
      : "box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
    const resizeCursor = isHorizontal ? "ew-resize" : "ns-resize";
    return {
      position: "relative",
      flexGrow: 0,
      flexShrink: 0,
      width: isHorizontal ? handleThickness : "100%",
      height: isHorizontal ? "100%" : handleThickness,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
      cursor: resizingEnabled ? resizeCursor : undefined,
      touchAction: resizingEnabled ? "none" : undefined,
      userSelect: "none",
      outline: "none",
      boxShadow: focused ? focusRingShadow : undefined,
      transition: transitionValue,
    };
  }, [focused, focusRingShadow, isHorizontal, handleThickness, reducedMotion, resizingEnabled]);

  const hairlineStyle = useMemo((): PrimitiveStyle => {
    const lineThickness = isActive ? 2 : 1;
    return {
      position: "absolute",
      width: isHorizontal ? lineThickness : "100%",
      height: isHorizontal ? "100%" : lineThickness,
      backgroundColor: isActive ? schemeTokens.ramps.brand.step8 : schemeTokens.borderSubtle,
      pointerEvents: "none",
      transition: reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), width var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };
  }, [
    isActive,
    isHorizontal,
    reducedMotion,
    schemeTokens.borderSubtle,
    schemeTokens.ramps.brand.step8,
  ]);

  const gripStyle = useMemo((): PrimitiveStyle => {
    const gripThickness = dragging ? 4 : 3;
    const gripLength = dragging ? 36 : 24;
    const transitionValue = reducedMotion
      ? undefined
      : [
          "width var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "height var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        ].join(", ");
    return {
      position: "relative",
      zIndex: 1,
      width: isHorizontal ? gripThickness : gripLength,
      height: isHorizontal ? gripLength : gripThickness,
      borderRadius: tokens.radii.full,
      backgroundColor: isActive ? schemeTokens.ramps.brand.step8 : schemeTokens.ramps.neutral.step7,
      opacity: isActive ? 1 : 0.65,
      pointerEvents: "none",
      transition: transitionValue,
    };
  }, [
    dragging,
    isActive,
    isHorizontal,
    reducedMotion,
    tokens.radii.full,
    schemeTokens.ramps.brand.step8,
    schemeTokens.ramps.neutral.step7,
  ]);

  return (
    <MeasuredView
      id={props.id}
      onMeasure={handleMeasure}
      ref={assignRootRef}
      style={rootStyle}
      testId={props.testId}
    >
      <Box
        style={primaryStyle}
        testId={props.testId !== undefined ? `${props.testId}-primary` : undefined}
      >
        {props.primary}
      </Box>

      <Box
        ariaLabel={props.handleLabel ?? "Resize panels"}
        ariaOrientation={isHorizontal ? "vertical" : "horizontal"}
        ariaValueMax={Math.round(maxRatio * 100)}
        ariaValueMin={collapsible ? 0 : Math.round(minRatio * 100)}
        ariaValueNow={Math.round(currentRatio * 100)}
        onBlur={handleBlur}
        onClick={handleClick}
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
        style={handleStyle}
        tabIndex={handleInteractive ? 0 : undefined}
        testId={props.testId !== undefined ? `${props.testId}-handle` : undefined}
      >
        <Box ariaHidden style={hairlineStyle} />
        <Box ariaHidden style={gripStyle} />
        {resizeHandle.showHud ? (
          <SurfaceFrame
            emphasis="solid"
            radius={tokens.radii.sm}
            style={{
              position: "absolute",
              zIndex: config.layout.zIndex.tooltip,
              paddingInline: 6,
              paddingBlock: 2,
              pointerEvents: "none",
              whiteSpace: "nowrap",
            }}
            testID={props.testId !== undefined ? `${props.testId}-hud` : undefined}
            tier="floating"
            tone="neutral"
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
                color: schemeTokens.ramps.neutral.onSolid,
              }}
            >
              {resizeHandle.hudLabel}
            </TextPrimitive>
          </SurfaceFrame>
        ) : null}
      </Box>

      <Box
        style={secondaryStyle}
        testId={props.testId !== undefined ? `${props.testId}-secondary` : undefined}
      >
        {props.secondary}
      </Box>
    </MeasuredView>
  );
}
