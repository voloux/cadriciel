import { useCallback, useMemo, useRef, useState } from "react";

import { computeRubberBandOffset, resolveAxisLock, resolveSwipeCommit } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { isNestedInteractiveEvent } from "../../card/utils/is-nested-interactive-event.js";
import { isEditableKeyTarget } from "../../carousel/utils/is-editable-key-target.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SwipeAction } from "../types/swipe-action.js";
import type { SwipeableRowProps } from "../types/swipeable-row-props.js";

interface SwipePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface SwipeKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

interface SwipeDragState {
  readonly x: number;
  readonly y: number;
  readonly time: number;
  readonly startOffset: number;
  readonly pointerId: number | undefined;
  axis: "none" | "horizontal" | "vertical";
}

const MAX_SWIPE_OFFSET = 160;
const EMPTY_SWIPE_ACTIONS: readonly SwipeAction[] = [];
const SWIPE_REBOUND_TRANSITION =
  "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";

function applySwipeTransform(node: unknown, transform: string, transition: string): void {
  if (typeof node === "object" && node !== null && "style" in node) {
    const styleObj: unknown = node.style;
    if (typeof styleObj === "object" && styleObj !== null) {
      Reflect.set(styleObj, "transform", transform);
      Reflect.set(styleObj, "transition", transition);
    }
  }
}

export function SwipeableRow(props: SwipeableRowProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const dirSign = isRtl ? -1 : 1;
  const gesturesConfig = config.interaction.gestures;

  const [offsetX, setOffsetX] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<SwipeDragState | null>(null);
  const latestOffsetRef = useRef(0);
  const crossedThresholdRef = useRef<"none" | "positive" | "negative">("none");
  const contentRef = useRef<unknown>(null);

  const isDisabled = props.disabled === true;
  const gesturesEnabled = gesturesConfig.enabled && !isDisabled;
  const leadingActions = props.leadingActions ?? EMPTY_SWIPE_ACTIONS;
  const trailingActions = props.trailingActions ?? EMPTY_SWIPE_ACTIONS;
  const hasLeading = leadingActions.length > 0;
  const hasTrailing = trailingActions.length > 0;
  const thresholdPx = props.thresholdPx ?? gesturesConfig.swipeThresholdPx;
  const velocityThreshold = props.velocityThreshold ?? gesturesConfig.swipeVelocityPxPerSec;
  const rubberBand = gesturesConfig.rubberBand;

  const { onSwipeCommit } = props;

  const handlePointerDown = useCallback(
    (event: SwipePointerEvent): void => {
      if (!gesturesEnabled || event.button !== 0) {
        return;
      }
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        time: Date.now(),
        startOffset: latestOffsetRef.current,
        pointerId: event.pointerId,
        axis: "none",
      };
      crossedThresholdRef.current = "none";
      setDragging(true);
    },
    [gesturesEnabled],
  );

  const handlePointerMove = useCallback(
    (event: SwipePointerEvent): void => {
      const start = dragStartRef.current;
      if (!gesturesEnabled || start === null) {
        return;
      }
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      const prevAxis = start.axis;
      const nextAxis = resolveAxisLock({ dx, dy, currentLock: prevAxis });
      start.axis = nextAxis;
      if (prevAxis === "none" && nextAxis === "horizontal") {
        safeSetPointerCapture(event.currentTarget, start.pointerId);
      }
      if (nextAxis === "vertical") {
        return;
      }
      const rawDelta = start.startOffset + dx * dirSign;
      let clamped = rawDelta;
      if (clamped > 0 && !hasLeading) {
        clamped = 0;
      }
      if (clamped < 0 && !hasTrailing) {
        clamped = 0;
      }
      const absDelta = Math.abs(clamped);
      if (absDelta > thresholdPx) {
        const excess = absDelta - thresholdPx;
        const damped = rubberBand
          ? thresholdPx +
            computeRubberBandOffset({
              overscrollDistance: excess,
              dimension: Math.max(1, MAX_SWIPE_OFFSET - thresholdPx),
            })
          : Math.min(MAX_SWIPE_OFFSET, absDelta);
        clamped = Math.sign(clamped) * Math.min(MAX_SWIPE_OFFSET, damped);
      } else {
        clamped = Math.max(-MAX_SWIPE_OFFSET, Math.min(MAX_SWIPE_OFFSET, clamped));
      }
      latestOffsetRef.current = clamped;
      const visualOffset = clamped * dirSign;
      applySwipeTransform(
        contentRef.current,
        visualOffset !== 0 ? `translate3d(${String(visualOffset)}px, 0, 0)` : "",
        "none",
      );

      let nextCrossed: "none" | "positive" | "negative" = "none";
      if (clamped >= thresholdPx) {
        nextCrossed = "positive";
      } else if (clamped <= -thresholdPx) {
        nextCrossed = "negative";
      }
      if (nextCrossed !== "none" && nextCrossed !== crossedThresholdRef.current) {
        tactile.trigger("selection");
      }
      crossedThresholdRef.current = nextCrossed;

      setOffsetX(clamped);
    },
    [dirSign, gesturesEnabled, hasLeading, hasTrailing, rubberBand, tactile, thresholdPx],
  );

  const handlePointerCancel = useCallback(
    (event: SwipePointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        // `lostpointercapture` also fires after a completed swipe; the gesture is already
        // resolved then, and resetting here would close the tray it just snapped open.
        return;
      }
      try {
        safeReleasePointerCapture(event.currentTarget, start.pointerId);
      } finally {
        dragStartRef.current = null;
        crossedThresholdRef.current = "none";
        latestOffsetRef.current = 0;
        applySwipeTransform(
          contentRef.current,
          "",
          reducedMotion ? "none" : SWIPE_REBOUND_TRANSITION,
        );
        setOffsetX(0);
        setDragging(false);
      }
    },
    [reducedMotion],
  );

  const handlePointerEnd = useCallback(
    (event?: SwipePointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        return;
      }
      try {
        safeReleasePointerCapture(event?.currentTarget, start.pointerId);
      } finally {
        dragStartRef.current = null;
        crossedThresholdRef.current = "none";
        setDragging(false);
      }

      if (start.axis !== "horizontal") {
        // A tap or a vertical scroll is not a swipe, so the resting offset is never
        // re-evaluated as a commit. A plain tap on the content closes an open tray;
        // taps on the tray's own buttons are left to their press handlers.
        if (
          start.axis === "none" &&
          start.startOffset !== 0 &&
          event !== undefined &&
          !isNestedInteractiveEvent(event)
        ) {
          latestOffsetRef.current = 0;
          setOffsetX(0);
        }
        return;
      }

      const elapsedSec = Math.max(0.016, (Date.now() - start.time) / 1000);
      const delta = latestOffsetRef.current;
      const velocity = (delta - start.startOffset) / elapsedSec;
      const movedOutward =
        Math.sign(delta) !== Math.sign(start.startOffset) ||
        Math.abs(delta) > Math.abs(start.startOffset);

      const result = resolveSwipeCommit({
        offset: delta,
        velocity,
        thresholdPx,
        velocityThreshold,
      });

      if (movedOutward && result.committed && result.direction !== "none") {
        setOffsetX(0);
        latestOffsetRef.current = 0;
        tactile.trigger("impactMedium");
        if (result.direction === "positive") {
          const primaryLeading = leadingActions[0];
          if (primaryLeading !== undefined) {
            primaryLeading.onAction();
          }
        } else {
          const primaryTrailing = trailingActions[0];
          if (primaryTrailing !== undefined) {
            primaryTrailing.onAction();
          }
        }
        if (onSwipeCommit !== undefined) {
          onSwipeCommit(result.direction);
        }
        return;
      }

      const snapThreshold = thresholdPx * 0.45;
      if (delta >= snapThreshold && hasLeading) {
        const trayWidth = Math.min(MAX_SWIPE_OFFSET, Math.max(72, leadingActions.length * 76));
        latestOffsetRef.current = trayWidth;
        setOffsetX(trayWidth);
        return;
      }
      if (delta <= -snapThreshold && hasTrailing) {
        const trayWidth = Math.min(MAX_SWIPE_OFFSET, Math.max(72, trailingActions.length * 76));
        latestOffsetRef.current = -trayWidth;
        setOffsetX(-trayWidth);
        return;
      }

      setOffsetX(0);
      latestOffsetRef.current = 0;
    },
    [
      thresholdPx,
      velocityThreshold,
      tactile,
      hasLeading,
      hasTrailing,
      leadingActions,
      trailingActions,
      onSwipeCommit,
    ],
  );

  const handleKeyDown = useCallback(
    (event: SwipeKeyEvent): void => {
      // Text fields inside the row keep their own arrow keys.
      if (isDisabled || isEditableKeyTarget(event)) {
        return;
      }
      if (event.key === "Escape") {
        if (latestOffsetRef.current !== 0) {
          event.preventDefault();
          latestOffsetRef.current = 0;
          setOffsetX(0);
          tactile.trigger("selection");
        }
        return;
      }
      const revealLeadingKey = isRtl ? "ArrowLeft" : "ArrowRight";
      const revealTrailingKey = isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key === revealLeadingKey) {
        event.preventDefault();
        if (latestOffsetRef.current < 0) {
          latestOffsetRef.current = 0;
          setOffsetX(0);
          tactile.trigger("selection");
        } else if (hasLeading) {
          const trayWidth = Math.min(MAX_SWIPE_OFFSET, Math.max(72, leadingActions.length * 76));
          latestOffsetRef.current = trayWidth;
          setOffsetX(trayWidth);
          tactile.trigger("selection");
        }
        return;
      }
      if (event.key === revealTrailingKey) {
        event.preventDefault();
        if (latestOffsetRef.current > 0) {
          latestOffsetRef.current = 0;
          setOffsetX(0);
          tactile.trigger("selection");
        } else if (hasTrailing) {
          const trayWidth = Math.min(MAX_SWIPE_OFFSET, Math.max(72, trailingActions.length * 76));
          latestOffsetRef.current = -trayWidth;
          setOffsetX(-trayWidth);
          tactile.trigger("selection");
        }
      }
    },
    [
      hasLeading,
      hasTrailing,
      isDisabled,
      isRtl,
      leadingActions.length,
      tactile,
      trailingActions.length,
    ],
  );

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "flex",
      flexDirection: "row",
      alignItems: "stretch",
      width: "100%",
      boxSizing: "border-box",
      userSelect: "none",
      touchAction: "pan-y",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const leadingCommitted = offsetX >= thresholdPx;
  const trailingCommitted = offsetX <= -thresholdPx;
  const revealProgress = Math.min(1, Math.abs(offsetX) / Math.max(1, thresholdPx));

  const renderActionButton = (
    action: SwipeAction,
    prefix: string,
    isCommitted: boolean,
    isHoverTray: boolean,
  ): ReactElement => {
    const tone = action.tone ?? "brand";
    const ramp = schemeTokens.ramps[tone];
    const iconScale = isHoverTray || reducedMotion ? 1 : 0.65 + 0.35 * revealProgress;
    return (
      <PressablePrimitive
        ariaLabel={action.label}
        disabled={isDisabled}
        key={action.id}
        onPress={() => {
          tactile.trigger("impactMedium");
          latestOffsetRef.current = 0;
          setOffsetX(0);
          action.onAction();
        }}
        style={{
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: tokens.spacing["1"] ?? 4,
          paddingInline: tokens.spacing["3"] ?? 12,
          paddingBlock: tokens.spacing["1.5"] ?? 6,
          backgroundColor: ramp.step9,
          color: ramp.onSolid,
          borderRadius: tokens.radii.sm,
          borderWidth: 0,
        }}
        testId={
          props.testId !== undefined ? `${props.testId}-${prefix}-action-${action.id}` : undefined
        }
        type="button"
      >
        {action.icon !== undefined ? (
          <Box
            ariaHidden
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              transform: iconScale !== 1 ? `scale(${iconScale.toFixed(3)})` : undefined,
              transition:
                dragging || reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              animation:
                isCommitted && !reducedMotion
                  ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
            }}
          >
            {action.icon}
          </Box>
        ) : null}
        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: tokens.typography.xs.fontSize,
            lineHeight: `${tokens.typography.xs.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
            color: ramp.onSolid,
          }}
        >
          {action.label}
        </TextPrimitive>
      </PressablePrimitive>
    );
  };

  const showHoverTray = hovered && !isDisabled && (hasLeading || hasTrailing);

  const visualOffsetX = offsetX * dirSign;

  return (
    <Box
      id={props.id}
      onKeyDown={handleKeyDown}
      onLostPointerCapture={handlePointerCancel}
      onPointerCancel={handlePointerCancel}
      onPointerDown={handlePointerDown}
      onPointerEnter={() => {
        setHovered(true);
      }}
      onPointerLeave={() => {
        setHovered(false);
        handlePointerEnd();
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      ref={props.ref}
      style={containerStyle}
      tabIndex={isDisabled ? -1 : 0}
      testId={props.testId}
    >
      {hasLeading && offsetX > 0 ? (
        <Box
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            insetInlineStart: 0,
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            paddingInline: tokens.spacing["2"] ?? 8,
            backgroundColor: schemeTokens.ramps[leadingActions[0]?.tone ?? "brand"].step3,
          }}
          testId={props.testId !== undefined ? `${props.testId}-leading-tray` : undefined}
        >
          {leadingActions.map((action, idx) =>
            renderActionButton(action, "leading", leadingCommitted && idx === 0, false),
          )}
        </Box>
      ) : null}

      {hasTrailing && offsetX < 0 ? (
        <Box
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            insetInlineEnd: 0,
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.spacing["1"] ?? 4,
            paddingInline: tokens.spacing["2"] ?? 8,
            backgroundColor: schemeTokens.ramps[trailingActions[0]?.tone ?? "danger"].step3,
          }}
          testId={props.testId !== undefined ? `${props.testId}-trailing-tray` : undefined}
        >
          {trailingActions.map((action, idx) =>
            renderActionButton(action, "trailing", trailingCommitted && idx === 0, false),
          )}
        </Box>
      ) : null}

      <Box
        ref={(el) => {
          contentRef.current = el;
        }}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          backgroundColor: "transparent",
          transform:
            visualOffsetX !== 0 ? `translate3d(${String(visualOffsetX)}px, 0, 0)` : undefined,
          transition: !dragging && !reducedMotion ? SWIPE_REBOUND_TRANSITION : "none",
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
      >
        <Box style={{ flex: 1, minWidth: 0 }}>{props.children}</Box>

        {showHoverTray ? (
          <Box
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              insetInlineEnd: 0,
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
              paddingInlineStart: 28,
              paddingInlineEnd: tokens.spacing["2"] ?? 8,
              backgroundImage: `linear-gradient(to ${isRtl ? "left" : "right"}, transparent 0%, ${schemeTokens.canvas} 32%)`,
            }}
            testId={props.testId !== undefined ? `${props.testId}-hover-tray` : undefined}
          >
            {leadingActions.map((action) =>
              renderActionButton(action, "hover-leading", false, true),
            )}
            {trailingActions.map((action) =>
              renderActionButton(action, "hover-trailing", false, true),
            )}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}
