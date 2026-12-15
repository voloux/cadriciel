import { useCallback, useMemo, useRef, useState } from "react";

import { resolveSwipeCommit } from "@voloux/core";
import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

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

interface SwipeDragState {
  readonly x: number;
  readonly y: number;
  readonly time: number;
  readonly startOffset: number;
  readonly pointerId: number | undefined;
  axis: "pending" | "horizontal" | "vertical";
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
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [offsetX, setOffsetX] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<SwipeDragState | null>(null);
  const latestOffsetRef = useRef(0);
  const crossedThresholdRef = useRef<"none" | "positive" | "negative">("none");
  const contentRef = useRef<unknown>(null);

  const isDisabled = props.disabled === true;
  const leadingActions = props.leadingActions ?? EMPTY_SWIPE_ACTIONS;
  const trailingActions = props.trailingActions ?? EMPTY_SWIPE_ACTIONS;
  const hasLeading = leadingActions.length > 0;
  const hasTrailing = trailingActions.length > 0;
  const thresholdPx = props.thresholdPx ?? 80;
  const velocityThreshold = props.velocityThreshold ?? 500;

  const { onSwipeCommit } = props;

  const handlePointerDown = useCallback(
    (event: SwipePointerEvent): void => {
      if (isDisabled) {
        return;
      }
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        time: Date.now(),
        startOffset: latestOffsetRef.current,
        pointerId: event.pointerId,
        axis: "pending",
      };
      crossedThresholdRef.current = "none";
      setDragging(true);
    },
    [isDisabled],
  );

  const handlePointerMove = useCallback(
    (event: SwipePointerEvent): void => {
      const start = dragStartRef.current;
      if (isDisabled || start === null) {
        return;
      }
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (start.axis === "pending" && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        if (Math.abs(dy) > Math.abs(dx)) {
          start.axis = "vertical";
          return;
        }
        start.axis = "horizontal";
        if (start.pointerId !== undefined) {
          event.currentTarget?.setPointerCapture?.(start.pointerId);
        }
      }
      if (start.axis === "vertical") {
        return;
      }
      const rawDelta = start.startOffset + dx;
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
        const damped = thresholdPx + Math.log1p(excess / 24) * 28;
        clamped = Math.sign(clamped) * Math.min(MAX_SWIPE_OFFSET, damped);
      } else {
        clamped = Math.max(-MAX_SWIPE_OFFSET, Math.min(MAX_SWIPE_OFFSET, clamped));
      }
      latestOffsetRef.current = clamped;
      applySwipeTransform(
        contentRef.current,
        clamped !== 0 ? `translate3d(${String(clamped)}px, 0, 0)` : "",
        "none",
      );

      let nextCrossed: "none" | "positive" | "negative" = "none";
      if (clamped >= thresholdPx) {
        nextCrossed = "positive";
      } else if (clamped <= -thresholdPx) {
        nextCrossed = "negative";
      }
      if (nextCrossed !== "none" && nextCrossed !== crossedThresholdRef.current) {
        haptics.trigger("selection");
      }
      crossedThresholdRef.current = nextCrossed;

      setOffsetX(clamped);
    },
    [isDisabled, hasLeading, hasTrailing, thresholdPx, haptics],
  );

  const handlePointerCancel = useCallback(
    (event: SwipePointerEvent): void => {
      const start = dragStartRef.current;
      if (start?.pointerId !== undefined) {
        event.currentTarget?.releasePointerCapture?.(start.pointerId);
      }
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
    },
    [reducedMotion],
  );

  const handlePointerEnd = useCallback(
    (event?: SwipePointerEvent): void => {
      const start = dragStartRef.current;
      if (start === null) {
        return;
      }
      if (start.pointerId !== undefined) {
        event?.currentTarget?.releasePointerCapture?.(start.pointerId);
      }
      dragStartRef.current = null;
      crossedThresholdRef.current = "none";
      setDragging(false);

      if (start.axis === "vertical") {
        return;
      }

      const elapsedSec = Math.max(0.016, (Date.now() - start.time) / 1000);
      const delta = latestOffsetRef.current;
      const velocity = (delta - start.startOffset) / elapsedSec;

      const result = resolveSwipeCommit({
        offset: delta,
        velocity,
        thresholdPx,
        velocityThreshold,
      });

      if (result.committed && result.direction !== "none") {
        setOffsetX(0);
        latestOffsetRef.current = 0;
        haptics.trigger("impactMedium");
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
      haptics,
      hasLeading,
      hasTrailing,
      leadingActions,
      trailingActions,
      onSwipeCommit,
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
          haptics.trigger("impactMedium");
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
            fontFamily: config.typography.fontFamily.sans.join(", "),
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

  return (
    <Box
      id={props.id}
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
      testId={props.testId}
    >
      {hasLeading && offsetX > 0 ? (
        <Box
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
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
            right: 0,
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
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          backgroundColor: schemeTokens.canvas,
          transform: offsetX !== 0 ? `translate3d(${String(offsetX)}px, 0, 0)` : undefined,
          transition: !dragging && !reducedMotion ? SWIPE_REBOUND_TRANSITION : "none",
          boxSizing: "border-box",
        }}
        testId={props.testId !== undefined ? `${props.testId}-content` : undefined}
      >
        <Box style={{ flex: 1, minWidth: 0 }}>{props.children}</Box>

        {showHoverTray ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
              paddingInline: tokens.spacing["2"] ?? 8,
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
