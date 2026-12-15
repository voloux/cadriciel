import { useCallback, useMemo, useState } from "react";

import { createRangeMachine } from "@voloux/core";
import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, MeasuredView, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";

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
  const haptics = useHaptics(config.interaction.haptics);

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
  const [trackRect, setTrackRect] = useState<BoundingRect>({ x: 0, y: 0, width: 240, height: 24 });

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
      if (nextLow === low && nextHigh === high) {
        return;
      }
      const nextTuple: readonly [number, number] = [nextLow, nextHigh];
      if (!isControlled) {
        setUncontrolledValue(nextTuple);
      }
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(nextTuple);
      }
    },
    [isDisabled, min, max, step, minGap, low, high, isControlled, haptics, onChange],
  );

  const handleThumbKeyDown = useCallback(
    (thumbIndex: 0 | 1, event: RangeKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const current = thumbIndex === 0 ? low : high;
      const pageStep = step * 10;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        commitThumb(thumbIndex, current + step);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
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
    [isDisabled, low, high, step, min, max, commitThumb],
  );

  const valueFromPointerEvent = useCallback(
    (event: RangePointerEvent): number => {
      const liveRect = event.currentTarget?.getBoundingClientRect?.();
      const left = liveRect !== undefined && liveRect.width > 0 ? liveRect.left : trackRect.x;
      const width = liveRect !== undefined && liveRect.width > 0 ? liveRect.width : trackRect.width;
      if (width <= 0) {
        return min;
      }
      const ratio = Math.max(0, Math.min(1, (event.clientX - left) / width));
      return min + ratio * (max - min);
    },
    [trackRect.x, trackRect.width, min, max],
  );

  const handleTrackPointerDown = useCallback(
    (event: RangePointerEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      const targetValue = valueFromPointerEvent(event);
      const distLow = Math.abs(targetValue - low);
      const distHigh = Math.abs(targetValue - high);
      const nearest: 0 | 1 = distLow <= distHigh ? 0 : 1;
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
    if (event.pointerId !== undefined) {
      event.currentTarget?.releasePointerCapture?.(event.pointerId);
    }
    setActiveThumb(null);
  }, []);

  const handleMeasure = useCallback((rect: BoundingRect): void => {
    setTrackRect(rect);
  }, []);

  const formattedLow = formatValue !== undefined ? formatValue(low) : String(low);
  const formattedHigh = formatValue !== undefined ? formatValue(high) : String(high);
  const ramp = schemeTokens.ramps[tone];
  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const showTooltips = props.showValueTooltip !== false;
  const isDragging = activeThumb !== null;
  const trackTransition =
    !isDragging && !reducedMotion
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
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

  let startShadow: string | undefined;
  if (focusedThumb === 0) {
    startShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  } else if (startActive) {
    startShadow = `0 0 0 4px ${ramp.step4}`;
  }

  let endShadow: string | undefined;
  if (focusedThumb === 1) {
    endShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  } else if (endActive) {
    endShadow = `0 0 0 4px ${ramp.step4}`;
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
          <Box
            style={{
              position: "relative",
              width: "100%",
              height: 6,
              borderRadius: tokens.radii.full,
              backgroundColor: schemeTokens.ramps.neutral.step4,
              overflow: "hidden",
            }}
          >
            <Box
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: "100%",
                transformOrigin: "left center",
                transform: `translateX(${String(lowPercent)}%) scaleX(${String(Math.max(0, highPercent - lowPercent) / 100)})`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step9,
                transition: trackTransition,
              }}
            />
          </Box>

          {showTooltips && mergedTooltips ? (
            <Box
              style={{
                position: "absolute",
                left: `${(lowPercent + highPercent) / 2}%`,
                bottom: 24,
                transform: "translateX(-50%)",
                paddingBlock: 2,
                paddingInline: 8,
                borderRadius: tokens.radii.full,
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
                  fontWeight: 600,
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
                  left: `${lowPercent}%`,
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
                    fontWeight: 600,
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
                  left: `${highPercent}%`,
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
                    fontWeight: 600,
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
            onFocus={() => {
              setFocusedThumb(0);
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
              left: `${lowPercent}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                startActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              borderRadius: tokens.radii.full,
              backgroundColor: schemeTokens.canvas,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: ramp.step9,
              boxShadow: startShadow,
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "grab",
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb-start` : undefined}
          />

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
            onFocus={() => {
              setFocusedThumb(1);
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
              left: `${highPercent}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                endActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              borderRadius: tokens.radii.full,
              backgroundColor: schemeTokens.canvas,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: ramp.step9,
              boxShadow: endShadow,
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "grab",
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb-end` : undefined}
          />
        </Box>
      </MeasuredView>
    </Box>
  );
}
