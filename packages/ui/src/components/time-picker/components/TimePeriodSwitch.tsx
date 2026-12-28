import { useCallback, useRef, useState } from "react";

import { useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { TimePeriodSwitchProps } from "../types/time_period_switch_props.js";

export function TimePeriodSwitch(props: TimePeriodSwitchProps): ReactElement {
  const {
    isPm,
    labels,
    disabled,
    activeBackgroundColor,
    activeColor,
    trackBackgroundColor,
    mutedColor,
    fontSize,
    paddingInline,
    borderRadius,
    testId,
    reducedMotion,
    onSelectPeriod,
  } = props;

  const tokens = useVolouxTokens();
  const semiboldWeight = FontWeightStyleResolver.resolve(
    useVolouxConfig().typography.weights.semibold,
  );
  const containerRef = useRef<unknown>(null);
  const [activeEl, setActiveEl] = useState<unknown>(null);
  const indicator = useSlidingIndicator({ containerRef, activeElement: activeEl, reducedMotion });

  const handleSelectPeriod = useCallback(
    (period: "AM" | "PM"): void => {
      if (disabled) {
        return;
      }
      onSelectPeriod(period);
    },
    [disabled, onSelectPeriod],
  );

  const periodSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: !disabled,
    thresholdPx: 14,
    onSwipeCommit: (dir) => {
      handleSelectPeriod(dir === 1 ? "PM" : "AM");
    },
  });

  return (
    <Box
      ariaLabel={`Period ${labels.AM} or ${labels.PM}`}
      onLostPointerCapture={periodSwipe.handlers.onLostPointerCapture}
      onPointerCancel={periodSwipe.handlers.onPointerCancel}
      onPointerDown={periodSwipe.handlers.onPointerDown}
      onPointerMove={periodSwipe.handlers.onPointerMove}
      onPointerUp={periodSwipe.handlers.onPointerUp}
      ref={(el) => {
        containerRef.current = el;
      }}
      role="group"
      style={{
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        padding: 2,
        borderRadius,
        backgroundColor: trackBackgroundColor,
        height: TextScaleResolver.resolveRoom(tokens, 36),
        boxSizing: "border-box",
        touchAction: periodSwipe.touchAction,
      }}
      swipeDirections={periodSwipe.swipeDirections}
      testId={testId}
    >
      {indicator.ready && indicator.rect !== null ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            borderRadius: Math.max(0, borderRadius - 2),
            backgroundColor: activeBackgroundColor,
            pointerEvents: "none",
            transform: `translate3d(${String(indicator.rect.x)}px, ${String(indicator.rect.y)}px, 0)`,
            width: indicator.rect.width,
            height: indicator.rect.height,
            transition:
              typeof indicator.indicatorStyle.transition === "string"
                ? indicator.indicatorStyle.transition
                : undefined,
          }}
        />
      ) : null}
      {(["AM", "PM"] as const).map((period) => {
        const optionIsPm = period === "PM";
        const isSelected = optionIsPm === isPm;
        return (
          <PressablePrimitive
            ariaLabel={`Select ${labels[period]}`}
            ariaPressed={isSelected}
            disabled={disabled}
            key={period}
            onPress={() => {
              handleSelectPeriod(period);
            }}
            ref={(el) => {
              if (isSelected && el !== activeEl) {
                setActiveEl(el);
              }
            }}
            style={{
              position: "relative",
              zIndex: 1,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: TextScaleResolver.resolveRoom(tokens, 32),
              height: TextScaleResolver.resolveRoom(tokens, 32),
              paddingInline,
              borderRadius: Math.max(0, borderRadius - 2),
              borderWidth: 0,
              backgroundColor:
                isSelected && !indicator.ready ? activeBackgroundColor : "transparent",
              color: isSelected ? activeColor : mutedColor,
              fontSize,
              fontWeight: semiboldWeight,
              letterSpacing: "0.06em",
              whiteSpace: "nowrap",
              cursor: disabled ? "not-allowed" : "pointer",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={testId !== undefined ? `${testId}-${period.toLowerCase()}` : undefined}
            type="button"
          >
            <TextPrimitive as="span">{labels[period]}</TextPrimitive>
          </PressablePrimitive>
        );
      })}
    </Box>
  );
}
