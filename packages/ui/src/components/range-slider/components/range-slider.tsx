import { useCallback, useMemo, useRef, useState } from "react";

import { createRangeMachine } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RangeSliderProps } from "../types/range-slider-props.js";

interface RangeKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

interface RangePointerEvent {
  readonly clientX: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly left: number;
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
  readonly preventDefault: () => void;
}

export function RangeSlider(props: RangeSliderProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = config.layout.direction === "rtl";

  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const step = props.step !== undefined && props.step > 0 ? props.step : 1;
  const minGap = Math.max(0, props.minGap ?? 0);
  const isDisabled = props.disabled === true;
  const tone = props.tone ?? "brand";
  const isControlled = props.value !== undefined;

  const [uncontrolledValue, setUncontrolledValue] = useState<readonly [number, number]>(
    props.defaultValue ?? [min, max],
  );
  const [focusedThumb, setFocusedThumb] = useState<0 | 1 | null>(null);
  const [activeThumb, setActiveThumb] = useState<0 | 1 | null>(null);
  const [hoveredThumb, setHoveredThumb] = useState<0 | 1 | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [trackRect, setTrackRect] = useState<BoundingRect>({ x: 0, y: 0, width: 240, height: 24 });
  const panSessionRef = useRef<{
    readonly pointerId: number;
    readonly startClientX: number;
    readonly startLow: number;
    readonly startHigh: number;
    readonly trackWidth: number;
    lastLow: number;
    lastHigh: number;
    atBoundary: boolean;
  } | null>(null);

  const rawLow = props.value !== undefined ? props.value[0] : uncontrolledValue[0];
  const rawHigh = props.value !== undefined ? props.value[1] : uncontrolledValue[1];

  const machine = useMemo(
    () => createRangeMachine({ min, max, step, minGap, initialValues: [rawLow, rawHigh] }),
    [min, max, step, minGap, rawLow, rawHigh],
  );

  const values = machine.getValues();
  const low = values[0];
  const high = values.length === 2 ? values[1] : values[0];
  const percentages = machine.getPercentages();
  const lowPercent = percentages[0] * 100;
  const highPercent = (percentages.length === 2 ? percentages[1] : percentages[0]) * 100;
  const mergedTooltips = machine.shouldMergeTooltips(trackRect.width, 48);

  const { onChange, formatValue } = props;
  const defaultLow = props.defaultValue?.[0] ?? min;
  const defaultHigh = props.defaultValue?.[1] ?? max;

  const commitThumb = useCallback(
    (thumbIndex: 0 | 1, rawNext: number): void => {
      if (isDisabled) {
        return;
      }
      const nextMachine = createRangeMachine({
        min,
        max,
        step,
        minGap,
        initialValues: [low, high],
      });
      const updated = nextMachine.setThumbValue(thumbIndex, rawNext);
      const nextLow = updated[0];
      const nextHigh = updated.length === 2 ? updated[1] : updated[0];
      const hitBoundary =
        nextLow <= min ||
        nextHigh >= max ||
        (minGap > 0 && nextHigh - nextLow <= minGap) ||
        rawNext < min ||
        rawNext > max ||
        (thumbIndex === 0 && rawNext > high - minGap) ||
        (thumbIndex === 1 && rawNext < low + minGap);
      if (nextLow === low && nextHigh === high) {
        if (hitBoundary) {
          tactile.trigger("boundary");
        }
        return;
      }
      const nextTuple: readonly [number, number] = [nextLow, nextHigh];
      if (!isControlled) {
        setUncontrolledValue(nextTuple);
      }
      tactile.trigger(hitBoundary ? "boundary" : "selection");
      if (onChange !== undefined) {
        onChange(nextTuple);
      }
    },
    [isDisabled, min, max, step, minGap, low, high, isControlled, tactile, onChange],
  );

  const startThumbDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      const nextMachine = createRangeMachine({
        min,
        max,
        step,
        minGap,
        initialValues: [low, high],
      });
      const updated = nextMachine.setThumbValue(0, defaultLow);
      const nextTuple: readonly [number, number] = [
        updated[0],
        updated.length === 2 ? updated[1] : updated[0],
      ];
      if (!isControlled) {
        setUncontrolledValue(nextTuple);
      }
      tactile.trigger("snap");
      if (onChange !== undefined && (nextTuple[0] !== low || nextTuple[1] !== high)) {
        onChange(nextTuple);
      }
    },
  });

  const endThumbDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      const nextMachine = createRangeMachine({
        min,
        max,
        step,
        minGap,
        initialValues: [low, high],
      });
      const updated = nextMachine.setThumbValue(1, defaultHigh);
      const nextTuple: readonly [number, number] = [
        updated[0],
        updated.length === 2 ? updated[1] : updated[0],
      ];
      if (!isControlled) {
        setUncontrolledValue(nextTuple);
      }
      tactile.trigger("snap");
      if (onChange !== undefined && (nextTuple[0] !== low || nextTuple[1] !== high)) {
        onChange(nextTuple);
      }
    },
  });

  const handleRangeBarPointerDown = useCallback(
    (event: {
      readonly clientX: number;
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
      readonly preventDefault: () => void;
      readonly stopPropagation: () => void;
    }): void => {
      if (isDisabled) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      const pointerId = event.pointerId ?? 1;
      safeSetPointerCapture(event.currentTarget, pointerId);
      panSessionRef.current = {
        pointerId,
        startClientX: event.clientX,
        startLow: low,
        startHigh: high,
        trackWidth: Math.max(1, trackRect.width),
        lastLow: low,
        lastHigh: high,
        atBoundary: low <= min || high >= max,
      };
      setIsPanning(true);
      tactile.trigger("dragStart");
    },
    [high, isDisabled, low, max, min, tactile, trackRect.width],
  );

  const handleRangeBarPointerMove = useCallback(
    (event: {
      readonly clientX: number;
      readonly pointerId?: number | undefined;
      readonly stopPropagation: () => void;
    }): void => {
      const session = panSessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 1) || isDisabled) {
        return;
      }
      event.stopPropagation();
      const deltaPx = (event.clientX - session.startClientX) * (isRtl ? -1 : 1);
      const rawValueDelta = (deltaPx / session.trackWidth) * (max - min);
      const snappedDelta = Math.round(rawValueDelta / step) * step;
      const span = session.startHigh - session.startLow;
      const candidateLow = session.startLow + snappedDelta;
      const clampedLow = Math.max(min, Math.min(max - span, candidateLow));
      const nextLow = Number(clampedLow.toFixed(10));
      const nextHigh = Number((nextLow + span).toFixed(10));
      const hitBoundary = nextLow <= min || nextHigh >= max;

      if (hitBoundary && !session.atBoundary) {
        session.atBoundary = true;
        tactile.trigger("boundary");
      } else if (!hitBoundary) {
        session.atBoundary = false;
      }

      if (nextLow !== session.lastLow || nextHigh !== session.lastHigh) {
        session.lastLow = nextLow;
        session.lastHigh = nextHigh;
        const nextTuple: readonly [number, number] = [nextLow, nextHigh];
        if (!isControlled) {
          setUncontrolledValue(nextTuple);
        }
        if (!hitBoundary) {
          tactile.trigger("selection");
        }
        if (onChange !== undefined) {
          onChange(nextTuple);
        }
      }
    },
    [isControlled, isDisabled, isRtl, max, min, onChange, step, tactile],
  );

  const handleRangeBarPointerEnd = useCallback(
    (event: {
      readonly pointerId?: number | undefined;
      readonly currentTarget?: unknown;
      readonly stopPropagation: () => void;
    }): void => {
      const session = panSessionRef.current;
      if (session === null || session.pointerId !== (event.pointerId ?? 1)) {
        return;
      }
      event.stopPropagation();
      safeReleasePointerCapture(event.currentTarget, session.pointerId);
      panSessionRef.current = null;
      setIsPanning(false);
    },
    [],
  );

  const handleThumbKeyDown = useCallback(
    (thumbIndex: 0 | 1, event: RangeKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const current = thumbIndex === 0 ? low : high;
      const pageStep = step * 10;
      const horizontalDelta = isRtl ? -step : step;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        commitThumb(thumbIndex, current + horizontalDelta);
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        commitThumb(thumbIndex, current - horizontalDelta);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        commitThumb(thumbIndex, current + step);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        commitThumb(thumbIndex, current - step);
        return;
      }
      if (event.key === "PageUp") {
        event.preventDefault();
        commitThumb(thumbIndex, current + pageStep);
        return;
      }
      if (event.key === "PageDown") {
        event.preventDefault();
        commitThumb(thumbIndex, current - pageStep);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        commitThumb(thumbIndex, min);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        commitThumb(thumbIndex, max);
      }
    },
    [isDisabled, low, high, step, isRtl, min, max, commitThumb],
  );

  const valueFromPointerEvent = useCallback(
    (event: RangePointerEvent): number => {
      const liveRect = event.currentTarget?.getBoundingClientRect?.();
      const left = liveRect !== undefined && liveRect.width > 0 ? liveRect.left : trackRect.x;
      const width = liveRect !== undefined && liveRect.width > 0 ? liveRect.width : trackRect.width;
      if (width <= 0) {
        return min;
      }
      const rawRatio = Math.max(0, Math.min(1, (event.clientX - left) / width));
      const ratio = isRtl ? 1 - rawRatio : rawRatio;
      return min + ratio * (max - min);
    },
    [trackRect.x, trackRect.width, isRtl, min, max],
  );

  const handleTrackPointerDown = useCallback(
    (event: RangePointerEvent): void => {
      if (isDisabled) {
        return;
      }
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      const targetValue = valueFromPointerEvent(event);
      const distLow = Math.abs(targetValue - low);
      const distHigh = Math.abs(targetValue - high);
      let nearest: 0 | 1 = distLow <= distHigh ? 0 : 1;
      if (distLow === distHigh && targetValue > high) {
        // Overlapping thumbs: the low thumb cannot move past the high one, so a press to the
        // right must grab the high thumb or nothing would move.
        nearest = 1;
      }
      setActiveThumb(nearest);
      commitThumb(nearest, targetValue);
    },
    [isDisabled, valueFromPointerEvent, low, high, commitThumb],
  );

  const handleTrackPointerMove = useCallback(
    (event: RangePointerEvent): void => {
      if (activeThumb === null || isDisabled) {
        return;
      }
      commitThumb(activeThumb, valueFromPointerEvent(event));
    },
    [activeThumb, isDisabled, commitThumb, valueFromPointerEvent],
  );

  const handleTrackPointerUp = useCallback((event: RangePointerEvent): void => {
    safeReleasePointerCapture(event.currentTarget, event.pointerId);
    setActiveThumb(null);
  }, []);

  const handleMeasure = useCallback((rect: BoundingRect): void => {
    setTrackRect(rect);
  }, []);

  const formattedLow = formatValue !== undefined ? formatValue(low) : String(low);
  const formattedHigh = formatValue !== undefined ? formatValue(high) : String(high);
  const ramp = schemeTokens.ramps[tone];
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const showTooltips = props.showValueTooltip !== false;
  const tooltipWeight = resolveFontWeight(config.typography.weights.semibold);
  const isDragging = activeThumb !== null || isPanning;
  const trackTransition =
    !isDragging && !reducedMotion
      ? "inset-inline-start var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "none";
  const tooltipTransition =
    !isDragging && !reducedMotion
      ? "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "none";
  const tooltipAnimation = reducedMotion
    ? undefined
    : "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  const startActive = (hoveredThumb === 0 || activeThumb === 0) && !isDisabled;
  const endActive = (hoveredThumb === 1 || activeThumb === 1) && !isDisabled;

  let thumbTransition: string | undefined;
  if (!reducedMotion) {
    thumbTransition = isDragging
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
      : "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  }

  const visualLowPercent = isRtl ? 100 - lowPercent : lowPercent;
  const visualHighPercent = isRtl ? 100 - highPercent : highPercent;

  let startSurfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    startSurfaceState = "disabled";
  } else if (activeThumb === 0) {
    startSurfaceState = "press";
  } else if (focusedThumb === 0) {
    startSurfaceState = "focus";
  } else if (hoveredThumb === 0) {
    startSurfaceState = "hover";
  }

  let endSurfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    endSurfaceState = "disabled";
  } else if (activeThumb === 1) {
    endSurfaceState = "press";
  } else if (focusedThumb === 1) {
    endSurfaceState = "focus";
  } else if (hoveredThumb === 1) {
    endSurfaceState = "hover";
  }

  let startThumbCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    startThumbCursor = "not-allowed";
  } else if (activeThumb === 0) {
    startThumbCursor = "grabbing";
  }

  let endThumbCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    endThumbCursor = "not-allowed";
  } else if (activeThumb === 1) {
    endThumbCursor = "grabbing";
  }

  let rangeBarCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    rangeBarCursor = "not-allowed";
  } else if (isPanning) {
    rangeBarCursor = "grabbing";
  }

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Range slider"}
      id={props.id}
      ref={props.ref}
      role="group"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        paddingTop: showTooltips ? 28 : 8,
        paddingBottom: 8,
        opacity: isDisabled ? 0.5 : 1,
        fontFamily,
        userSelect: "none",
        ...props.style,
      }}
      testId={props.testId}
    >
      <MeasuredView onMeasure={handleMeasure} style={{ position: "relative", width: "100%" }}>
        <Box
          onLostPointerCapture={handleTrackPointerUp}
          onPointerCancel={handleTrackPointerUp}
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handleTrackPointerMove}
          onPointerUp={handleTrackPointerUp}
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            height: 24,
            width: "100%",
            touchAction: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-track` : undefined}
        >
          <SurfaceFrame
            emphasis="soft"
            radius={tokens.radii.full}
            style={{
              position: "relative",
              width: "100%",
              height: 6,
              overflow: "hidden",
              boxSizing: "border-box",
              borderWidth: 0,
              backgroundColor: schemeTokens.ramps.neutral.step4,
            }}
            suppressTransform
            tier="recessed"
            tone="neutral"
          >
            <Box
              onLostPointerCapture={handleRangeBarPointerEnd}
              onPointerCancel={handleRangeBarPointerEnd}
              onPointerDown={handleRangeBarPointerDown}
              onPointerMove={handleRangeBarPointerMove}
              onPointerUp={handleRangeBarPointerEnd}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                insetInlineStart: `${lowPercent}%`,
                width: `${Math.max(0, highPercent - lowPercent)}%`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step9,
                cursor: rangeBarCursor,
                touchAction: "none",
                transition: trackTransition,
              }}
              testId={props.testId !== undefined ? `${props.testId}-range-bar` : undefined}
            />
          </SurfaceFrame>

          {showTooltips && mergedTooltips ? (
            <Box
              style={{
                position: "absolute",
                left: `${(visualLowPercent + visualHighPercent) / 2}%`,
                bottom: 24,
                transform: "translateX(-50%)",
                paddingBlock: 2,
                paddingInline: 8,
                borderRadius: tokens.radii.sm,
                backgroundColor: schemeTokens.foreground,
                color: schemeTokens.canvas,
                pointerEvents: "none",
                transition: tooltipTransition,
                animation: tooltipAnimation,
              }}
              testId={props.testId !== undefined ? `${props.testId}-merged-tooltip` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: tooltipWeight,
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.canvas,
                  whiteSpace: "nowrap",
                }}
              >
                {`${formattedLow} – ${formattedHigh}`}
              </TextPrimitive>
            </Box>
          ) : null}

          {showTooltips && !mergedTooltips ? (
            <>
              <Box
                style={{
                  position: "absolute",
                  left: `${visualLowPercent}%`,
                  bottom: 24,
                  transform: "translateX(-50%)",
                  paddingBlock: 2,
                  paddingInline: 6,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: schemeTokens.foreground,
                  color: schemeTokens.canvas,
                  pointerEvents: "none",
                  transition: tooltipTransition,
                  animation: tooltipAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-tooltip-start` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: tooltipWeight,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.canvas,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formattedLow}
                </TextPrimitive>
              </Box>
              <Box
                style={{
                  position: "absolute",
                  left: `${visualHighPercent}%`,
                  bottom: 24,
                  transform: "translateX(-50%)",
                  paddingBlock: 2,
                  paddingInline: 6,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: schemeTokens.foreground,
                  color: schemeTokens.canvas,
                  pointerEvents: "none",
                  transition: tooltipTransition,
                  animation: tooltipAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-tooltip-end` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: tooltipWeight,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.canvas,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formattedHigh}
                </TextPrimitive>
              </Box>
            </>
          ) : null}

          <Box
            ariaDisabled={isDisabled}
            ariaLabel={props.ariaLabelStart ?? "Minimum value"}
            ariaValueMax={high - minGap}
            ariaValueMin={min}
            ariaValueNow={low}
            ariaValueText={formattedLow}
            onBlur={() => {
              setFocusedThumb(null);
            }}
            onClick={(event) => {
              event.stopPropagation();
              startThumbDoubleTap.handleTap({
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }}
            onFocus={() => {
              setFocusedThumb(shouldShowFocusRing() ? 0 : null);
            }}
            onKeyDown={(event) => {
              handleThumbKeyDown(0, event);
            }}
            onPointerEnter={() => {
              if (!isDisabled) {
                setHoveredThumb(0);
              }
            }}
            onPointerLeave={() => {
              setHoveredThumb((prev) => (prev === 0 ? null : prev));
            }}
            role="slider"
            style={{
              position: "absolute",
              left: `${visualLowPercent}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                startActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              outline: "none",
              cursor: startThumbCursor,
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb-start` : undefined}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              focused={focusedThumb === 0}
              radius={tokens.radii.full}
              state={startSurfaceState}
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                boxSizing: "border-box",
                pointerEvents: "none",
              }}
              suppressTransform
              tier="raised"
              tone={tone}
            />
          </Box>

          <Box
            ariaDisabled={isDisabled}
            ariaLabel={props.ariaLabelEnd ?? "Maximum value"}
            ariaValueMax={max}
            ariaValueMin={low + minGap}
            ariaValueNow={high}
            ariaValueText={formattedHigh}
            onBlur={() => {
              setFocusedThumb(null);
            }}
            onClick={(event) => {
              event.stopPropagation();
              endThumbDoubleTap.handleTap({
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }}
            onFocus={() => {
              setFocusedThumb(shouldShowFocusRing() ? 1 : null);
            }}
            onKeyDown={(event) => {
              handleThumbKeyDown(1, event);
            }}
            onPointerEnter={() => {
              if (!isDisabled) {
                setHoveredThumb(1);
              }
            }}
            onPointerLeave={() => {
              setHoveredThumb((prev) => (prev === 1 ? null : prev));
            }}
            role="slider"
            style={{
              position: "absolute",
              left: `${visualHighPercent}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                endActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              outline: "none",
              cursor: endThumbCursor,
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb-end` : undefined}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              focused={focusedThumb === 1}
              radius={tokens.radii.full}
              state={endSurfaceState}
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                boxSizing: "border-box",
                pointerEvents: "none",
              }}
              suppressTransform
              tier="raised"
              tone={tone}
            />
          </Box>
        </Box>
      </MeasuredView>
    </Box>
  );
}
