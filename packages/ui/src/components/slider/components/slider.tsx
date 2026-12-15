import { useCallback, useMemo, useState } from "react";

import { createRangeMachine } from "@voloux/core";
import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, MeasuredView, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { buildSliderTicks } from "../utils/build-slider-ticks.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";

import type { SliderProps } from "../types/slider-props.js";

interface SliderKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

interface SliderPointerEvent {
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

export function Slider(props: SliderProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const step = props.step !== undefined && props.step > 0 ? props.step : 1;
  const isDisabled = props.disabled === true;
  const tone = props.tone ?? "brand";
  const isControlled = props.value !== undefined;

  const [uncontrolledValue, setUncontrolledValue] = useState<number>(props.defaultValue ?? min);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [thumbHovered, setThumbHovered] = useState(false);
  const [trackRect, setTrackRect] = useState<BoundingRect>({ x: 0, y: 0, width: 200, height: 24 });

  const rawCurrent = isControlled ? (props.value ?? min) : uncontrolledValue;

  const machine = useMemo(
    () => createRangeMachine({ min, max, step, initialValues: [rawCurrent] }),
    [min, max, step, rawCurrent],
  );

  const currentValue = machine.getValues()[0];
  const percent = machine.getPercentages()[0] * 100;

  const { onChange, formatValue } = props;

  const commitValue = useCallback(
    (nextRaw: number): void => {
      if (isDisabled) {
        return;
      }
      const nextMachine = createRangeMachine({ min, max, step, initialValues: [currentValue] });
      const updated = nextMachine.setThumbValue(0, nextRaw)[0];
      if (updated === currentValue) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(updated);
      }
      haptics.trigger("selection");
      if (onChange !== undefined) {
        onChange(updated);
      }
    },
    [isDisabled, min, max, step, currentValue, isControlled, haptics, onChange],
  );

  const handleKeyDown = useCallback(
    (event: SliderKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      const pageStep = step * 10;
      if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        event.preventDefault();
        commitValue(currentValue + step);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        event.preventDefault();
        commitValue(currentValue - step);
        return;
      }
      if (event.key === "PageUp") {
        event.preventDefault();
        commitValue(currentValue + pageStep);
        return;
      }
      if (event.key === "PageDown") {
        event.preventDefault();
        commitValue(currentValue - pageStep);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        commitValue(min);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        commitValue(max);
      }
    },
    [isDisabled, step, currentValue, min, max, commitValue],
  );

  const updateFromPointerEvent = useCallback(
    (event: SliderPointerEvent): void => {
      const liveRect = event.currentTarget?.getBoundingClientRect?.();
      const left = liveRect !== undefined && liveRect.width > 0 ? liveRect.left : trackRect.x;
      const width = liveRect !== undefined && liveRect.width > 0 ? liveRect.width : trackRect.width;
      if (width <= 0) {
        return;
      }
      const ratio = Math.max(0, Math.min(1, (event.clientX - left) / width));
      commitValue(min + ratio * (max - min));
    },
    [trackRect.x, trackRect.width, min, max, commitValue],
  );

  const handleTrackPointerDown = useCallback(
    (event: SliderPointerEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      setDragging(true);
      updateFromPointerEvent(event);
    },
    [isDisabled, updateFromPointerEvent],
  );

  const handleTrackPointerMove = useCallback(
    (event: SliderPointerEvent): void => {
      if (!dragging || isDisabled) {
        return;
      }
      updateFromPointerEvent(event);
    },
    [dragging, isDisabled, updateFromPointerEvent],
  );

  const handleTrackPointerUp = useCallback((event: SliderPointerEvent): void => {
    if (event.pointerId !== undefined) {
      event.currentTarget?.releasePointerCapture?.(event.pointerId);
    }
    setDragging(false);
  }, []);

  const handleMeasure = useCallback((rect: BoundingRect): void => {
    setTrackRect(rect);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(true);
  }, []);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const ticks = useMemo(() => {
    if (props.showTicks !== true) {
      return [];
    }
    return buildSliderTicks(min, max, step);
  }, [props.showTicks, min, max, step]);

  const formattedValue =
    formatValue !== undefined ? formatValue(currentValue) : String(currentValue);
  const ramp = schemeTokens.ramps[tone];
  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const thumbActive = (thumbHovered || dragging) && !isDisabled;
  const trackTransition =
    !dragging && !reducedMotion
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "none";

  let thumbTransition: string | undefined;
  if (!reducedMotion) {
    thumbTransition = dragging
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
      : "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  }

  let thumbShadow: string | undefined;
  if (focused) {
    thumbShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  } else if (thumbActive) {
    thumbShadow = `0 0 0 4px ${ramp.step4}`;
  }

  let thumbCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    thumbCursor = "not-allowed";
  } else if (dragging) {
    thumbCursor = "grabbing";
  }

  return (
    <Box
      id={props.id}
      ref={props.ref}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        paddingTop: props.showValueTooltip === true ? 28 : 8,
        paddingBottom: props.showTicks === true ? 12 : 8,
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
                transform: `scaleX(${String(percent / 100)})`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step9,
                transition: trackTransition,
              }}
            />
          </Box>

          {props.showValueTooltip === true ? (
            <Box
              style={{
                position: "absolute",
                left: `${percent}%`,
                bottom: 24,
                transform: "translateX(-50%)",
                paddingBlock: 2,
                paddingInline: 6,
                borderRadius: tokens.radii.sm,
                backgroundColor: schemeTokens.foreground,
                color: schemeTokens.canvas,
                pointerEvents: "none",
                transition:
                  !dragging && !reducedMotion
                    ? "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : "none",
                animation: reducedMotion
                  ? undefined
                  : "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
              testId={props.testId !== undefined ? `${props.testId}-tooltip` : undefined}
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
                {formattedValue}
              </TextPrimitive>
            </Box>
          ) : null}

          <Box
            ariaDisabled={isDisabled}
            ariaLabel={props.ariaLabel ?? "Slider"}
            ariaValueMax={max}
            ariaValueMin={min}
            ariaValueNow={currentValue}
            ariaValueText={formattedValue}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            onPointerEnter={() => {
              if (!isDisabled) {
                setThumbHovered(true);
              }
            }}
            onPointerLeave={() => {
              setThumbHovered(false);
            }}
            role="slider"
            style={{
              position: "absolute",
              left: `${percent}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                thumbActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              borderRadius: tokens.radii.full,
              backgroundColor: schemeTokens.canvas,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: ramp.step9,
              boxShadow: thumbShadow,
              outline: "none",
              cursor: thumbCursor,
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb` : undefined}
          />
        </Box>

        {ticks.length > 0 ? (
          <Box
            style={{ position: "relative", width: "100%", height: 8, marginTop: 2 }}
            testId={props.testId !== undefined ? `${props.testId}-ticks` : undefined}
          >
            {ticks.map((tick) => {
              const span = max - min;
              const tickPercent = span === 0 ? 0 : ((tick - min) / span) * 100;
              return (
                <Box
                  key={`tick-${tick}`}
                  style={{
                    position: "absolute",
                    left: `${tickPercent}%`,
                    top: 0,
                    width: 2,
                    height: 6,
                    transform: "translateX(-50%)",
                    borderRadius: tokens.radii.full,
                    backgroundColor:
                      tick <= currentValue ? ramp.step9 : schemeTokens.ramps.neutral.step6,
                  }}
                />
              );
            })}
          </Box>
        ) : null}
      </MeasuredView>
    </Box>
  );
}
