import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import {
  MotionView,
  usePressMotion,
  useReducedMotion,
  useSlidingIndicator,
} from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { formatTimeSegment } from "../utils/format-time-segment.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TimePickerProps } from "../types/time-picker-props.js";
import type { TimeValue } from "../types/time-value.js";

type TimeSegment = "hours" | "minutes" | "seconds";

interface TimeKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

function wrapValue(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

interface TimeStepButtonProps {
  readonly ariaLabel: string;
  readonly disabled: boolean;
  readonly iconName: "chevron-up" | "chevron-down";
  readonly hoverBackgroundColor: string;
  readonly hoverColor: string;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
  readonly onHoldStart?: (() => void) | undefined;
  readonly onHoldEnd?: (() => void) | undefined;
}

function TimeStepButton(btnProps: TimeStepButtonProps): ReactElement {
  const {
    ariaLabel,
    disabled,
    iconName,
    hoverBackgroundColor,
    hoverColor,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onPress,
    onHoldStart,
    onHoldEnd,
  } = btnProps;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const heldRef = useRef(false);
  // startHoldRepeat is a no-op when scrubbing is disabled; in that case the click must step.
  const holdEnabled = useVolouxConfig().interaction.scrubbing.enabled;

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled,
    pressScale,
    pressOpacity,
    hoverLift: 0,
    reducedMotion,
  });

  return (
    <MotionView
      opacity={pressMotion.opacity}
      scale={pressMotion.scale}
      style={{ display: "inline-flex" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaLabel={ariaLabel}
        disabled={disabled}
        onHoverIn={() => {
          if (!disabled) {
            setHovered(true);
          }
        }}
        onHoverOut={() => {
          setHovered(false);
          setPressed(false);
          if (heldRef.current) {
            onHoldEnd?.();
          }
        }}
        onKeyDown={() => {
          // A pointer press that never produced a click must not swallow keyboard activation.
          heldRef.current = false;
        }}
        onPress={() => {
          if (heldRef.current) {
            heldRef.current = false;
            return;
          }
          onPress();
        }}
        onPressIn={() => {
          if (!disabled) {
            setPressed(true);
            if (holdEnabled && onHoldStart !== undefined) {
              heldRef.current = true;
              onHoldStart();
            }
          }
        }}
        onPressOut={() => {
          setPressed(false);
          onHoldEnd?.();
        }}
        style={{
          ...style,
          backgroundColor: hovered && !disabled ? hoverBackgroundColor : style.backgroundColor,
          color: hovered && !disabled ? hoverColor : style.color,
          cursor: disabled ? "not-allowed" : "pointer",
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <Icon name={iconName} size={14} />
      </PressablePrimitive>
    </MotionView>
  );
}

interface TimePeriodSwitchProps {
  readonly isPm: boolean;
  readonly disabled: boolean;
  readonly activeBackgroundColor: string;
  readonly activeColor: string;
  readonly trackBackgroundColor: string;
  readonly mutedColor: string;
  readonly fontSize: number;
  readonly paddingInline: number;
  readonly borderRadius: number;
  readonly testId?: string | undefined;
  readonly reducedMotion: boolean;
  readonly onSelectPeriod: (period: "AM" | "PM") => void;
}

function TimePeriodSwitch(btnProps: TimePeriodSwitchProps): ReactElement {
  const {
    isPm,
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
  } = btnProps;

  const semiboldWeight = resolveFontWeight(useVolouxConfig().typography.weights.semibold);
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
      ariaLabel="Period AM or PM"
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
        height: 36,
        boxSizing: "border-box",
        touchAction: disabled ? undefined : "pan-y",
      }}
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
      {(["AM", "PM"] as const).map((periodLabel) => {
        const optionIsPm = periodLabel === "PM";
        const isSelected = optionIsPm === isPm;
        return (
          <PressablePrimitive
            ariaLabel={`Select ${periodLabel}`}
            ariaPressed={isSelected}
            disabled={disabled}
            key={periodLabel}
            onPress={() => {
              handleSelectPeriod(periodLabel);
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
              minWidth: 32,
              height: 32,
              paddingInline,
              borderRadius: Math.max(0, borderRadius - 2),
              borderWidth: 0,
              backgroundColor:
                isSelected && !indicator.ready ? activeBackgroundColor : "transparent",
              color: isSelected ? activeColor : mutedColor,
              fontSize,
              fontWeight: semiboldWeight,
              letterSpacing: "0.06em",
              cursor: disabled ? "not-allowed" : "pointer",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={testId !== undefined ? `${testId}-${periodLabel.toLowerCase()}` : undefined}
            type="button"
          >
            <TextPrimitive as="span">{periodLabel}</TextPrimitive>
          </PressablePrimitive>
        );
      })}
    </Box>
  );
}

export function TimePicker(props: TimePickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const formField = useContext(FormFieldContext);
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = config.layout.direction === "rtl";
  const scrubbingEnabled =
    config.interaction.scrubbing.enabled && props.disabled !== true && formField?.disabled !== true;

  const hourFormat = props.hourFormat ?? "24";
  const minuteStep = Math.max(1, Math.min(30, props.minuteStep ?? 1));
  const secondStep = Math.max(1, Math.min(30, props.secondStep ?? 1));
  const showSeconds = props.showSeconds === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const tone = props.tone ?? "brand";

  const [internalTime, setInternalTime] = useState<TimeValue>({
    hours: wrapValue(props.hours ?? 0, 24),
    minutes: wrapValue(props.minutes ?? 0, 60),
    seconds: wrapValue(props.seconds ?? 0, 60),
  });
  const [focusedSegment, setFocusedSegment] = useState<TimeSegment | null>(null);
  const [focusVisible, setFocusVisible] = useState(false);
  const [rollDirection, setRollDirection] = useState<
    Readonly<Record<TimeSegment, "up" | "down" | null>>
  >({ hours: null, minutes: null, seconds: null });
  const segmentRefs = useRef<Partial<Record<TimeSegment, unknown>>>({});
  const digitBufferRef = useRef<{ segment: TimeSegment | null; digits: string; timestamp: number }>(
    { segment: null, digits: "", timestamp: 0 },
  );

  const hours = props.hours !== undefined ? wrapValue(props.hours, 24) : internalTime.hours;
  const minutes = props.minutes !== undefined ? wrapValue(props.minutes, 60) : internalTime.minutes;
  const seconds = props.seconds !== undefined ? wrapValue(props.seconds, 60) : internalTime.seconds;

  const { onChange } = props;

  const commitTime = useCallback(
    (next: TimeValue): void => {
      if (isDisabled) {
        return;
      }
      const normalized: TimeValue = {
        hours: wrapValue(next.hours, 24),
        minutes: wrapValue(next.minutes, 60),
        seconds: wrapValue(next.seconds, 60),
      };
      tactile.trigger("selection");
      setInternalTime(normalized);
      if (onChange !== undefined) {
        onChange(normalized);
      }
    },
    [isDisabled, tactile, onChange],
  );

  const stepHours = useCallback(
    (delta: number): void => {
      setRollDirection((prev) => ({ ...prev, hours: delta >= 0 ? "up" : "down" }));
      commitTime({ hours: hours + delta, minutes, seconds });
    },
    [commitTime, hours, minutes, seconds],
  );

  const stepMinutes = useCallback(
    (delta: number): void => {
      setRollDirection((prev) => ({ ...prev, minutes: delta >= 0 ? "up" : "down" }));
      commitTime({ hours, minutes: minutes + delta, seconds });
    },
    [commitTime, hours, minutes, seconds],
  );

  const stepSeconds = useCallback(
    (delta: number): void => {
      setRollDirection((prev) => ({ ...prev, seconds: delta >= 0 ? "up" : "down" }));
      commitTime({ hours, minutes, seconds: seconds + delta });
    },
    [commitTime, hours, minutes, seconds],
  );

  const hoursScrub = useScrubDrag({
    axis: "vertical",
    value: hours,
    step: 1,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextHours) => {
      setRollDirection((prev) => ({ ...prev, hours: nextHours >= hours ? "up" : "down" }));
      commitTime({ hours: nextHours, minutes, seconds });
    },
  });

  const minutesScrub = useScrubDrag({
    axis: "vertical",
    value: minutes,
    step: minuteStep,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextMinutes) => {
      setRollDirection((prev) => ({ ...prev, minutes: nextMinutes >= minutes ? "up" : "down" }));
      commitTime({ hours, minutes: nextMinutes, seconds });
    },
  });

  const secondsScrub = useScrubDrag({
    axis: "vertical",
    value: seconds,
    step: secondStep,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextSeconds) => {
      setRollDirection((prev) => ({ ...prev, seconds: nextSeconds >= seconds ? "up" : "down" }));
      commitTime({ hours, minutes, seconds: nextSeconds });
    },
  });

  const stepFnsRef = useRef({ stepHours, stepMinutes, stepSeconds });
  useEffect(() => {
    stepFnsRef.current = { stepHours, stepMinutes, stepSeconds };
  }, [stepHours, stepMinutes, stepSeconds]);

  const setPeriod = useCallback(
    (period: "AM" | "PM"): void => {
      const targetPm = period === "PM";
      if (targetPm === hours >= 12) {
        return;
      }
      const nextHours = targetPm ? hours + 12 : hours - 12;
      commitTime({ hours: nextHours, minutes, seconds });
    },
    [commitTime, hours, minutes, seconds],
  );

  const orderedSegments = useMemo<readonly TimeSegment[]>(
    () => (showSeconds ? ["hours", "minutes", "seconds"] : ["hours", "minutes"]),
    [showSeconds],
  );

  const handleSegmentKeyDown = useCallback(
    (segment: TimeSegment, event: TimeKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const currentIdx = orderedSegments.indexOf(segment);
        if (currentIdx !== -1) {
          const rightDelta = isRtl ? -1 : 1;
          const delta = event.key === "ArrowRight" ? rightDelta : -rightDelta;
          const nextIdx = (currentIdx + delta + orderedSegments.length) % orderedSegments.length;
          const nextSegment = orderedSegments[nextIdx];
          if (nextSegment !== undefined) {
            event.preventDefault();
            focusDomElement(segmentRefs.current[nextSegment]);
          }
        }
        return;
      }
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        const now = Date.now();
        const prev = digitBufferRef.current;
        const nextDigits =
          prev.segment === segment && now - prev.timestamp < 800 && prev.digits.length < 2
            ? `${prev.digits}${event.key}`
            : event.key;
        digitBufferRef.current = { segment, digits: nextDigits, timestamp: now };
        const parsed = Number.parseInt(nextDigits, 10);
        if (segment === "hours") {
          const maxH = hourFormat === "12" ? 12 : 23;
          const clamped = Math.min(maxH, parsed);
          if (hourFormat === "12") {
            const base = clamped === 12 ? 0 : clamped;
            commitTime({ hours: hours >= 12 ? base + 12 : base, minutes, seconds });
          } else {
            commitTime({ hours: clamped, minutes, seconds });
          }
        } else if (segment === "minutes") {
          commitTime({ hours, minutes: Math.min(59, parsed), seconds });
        } else {
          commitTime({ hours, minutes, seconds: Math.min(59, parsed) });
        }
        return;
      }
      if (segment === "hours") {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          stepHours(1);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          stepHours(-1);
        } else if (event.key === "Home") {
          event.preventDefault();
          commitTime({ hours: 0, minutes, seconds });
        } else if (event.key === "End") {
          event.preventDefault();
          commitTime({ hours: 23, minutes, seconds });
        }
        return;
      }
      if (segment === "minutes") {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          stepMinutes(minuteStep);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          stepMinutes(-minuteStep);
        } else if (event.key === "Home") {
          event.preventDefault();
          commitTime({ hours, minutes: 0, seconds });
        } else if (event.key === "End") {
          event.preventDefault();
          commitTime({ hours, minutes: 60 - minuteStep, seconds });
        }
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        stepSeconds(secondStep);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        stepSeconds(-secondStep);
      } else if (event.key === "Home") {
        event.preventDefault();
        commitTime({ hours, minutes, seconds: 0 });
      } else if (event.key === "End") {
        event.preventDefault();
        commitTime({ hours, minutes, seconds: 60 - secondStep });
      }
    },
    [
      isDisabled,
      isRtl,
      orderedSegments,
      hourFormat,
      stepHours,
      stepMinutes,
      stepSeconds,
      minuteStep,
      secondStep,
      commitTime,
      hours,
      minutes,
      seconds,
    ],
  );

  const isPm = hours >= 12;
  let displayHour = hours;
  if (hourFormat === "12") {
    const mod12 = hours % 12;
    displayHour = mod12 === 0 ? 12 : mod12;
  }

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["2"] ?? 8,
      fontFamily: config.typography.fontFamily.mono.join(", "),
      fontVariantNumeric: "tabular-nums",
      color: schemeTokens.foreground,
      opacity: isDisabled ? 0.5 : 1,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    tokens.spacing,
    config.typography.fontFamily.mono,
    schemeTokens.foreground,
    isDisabled,
    props.style,
  ]);

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const stepButtonStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 32,
    height: 24,
    borderRadius: tokens.radii.sm,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: schemeTokens.foregroundMuted,
  };

  const stepHoverBg = schemeTokens.ramps.neutral.step3;
  const stepHoverColor = schemeTokens.foreground;
  const semiboldWeight = resolveFontWeight(config.typography.weights.semibold);

  let frameState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    frameState = "disabled";
  } else if (focusedSegment !== null) {
    frameState = "focus";
  } else if (isInvalid) {
    frameState = "invalid";
  }

  return (
    <SurfaceFrame
      ariaLabel={formField?.labelId !== undefined ? undefined : "Time picker"}
      ariaLabelledBy={formField?.labelId}
      emphasis={emphasis}
      focused={focusedSegment !== null && focusVisible}
      id={props.id ?? formField?.fieldId}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      role="group"
      state={frameState}
      style={rootStyle}
      testID={props.testId}
      tier="raised"
      tone={isInvalid ? "danger" : "neutral"}
    >
      <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
        <TimeStepButton
          ariaLabel="Increment hours"
          disabled={isDisabled}
          hoverBackgroundColor={stepHoverBg}
          hoverColor={stepHoverColor}
          iconName="chevron-up"
          onHoldEnd={hoursScrub.stopHoldRepeat}
          onHoldStart={() => {
            hoursScrub.startHoldRepeat(() => {
              stepFnsRef.current.stepHours(1);
            });
          }}
          onPress={() => {
            stepHours(1);
          }}
          pressOpacity={config.interaction.press.opacity}
          pressScale={config.interaction.press.scale}
          reducedMotion={reducedMotion}
          style={stepButtonStyle}
          testId={prefix !== undefined ? `${prefix}hours-inc` : undefined}
        />
        <Box
          ariaLabel="Hours"
          ariaValueMax={hourFormat === "12" ? 12 : 23}
          ariaValueMin={hourFormat === "12" ? 1 : 0}
          ariaValueNow={displayHour}
          ariaValueText={
            hourFormat === "12" ? `${String(displayHour)} ${isPm ? "PM" : "AM"}` : undefined
          }
          onBlur={() => {
            setFocusedSegment((prev) => (prev === "hours" ? null : prev));
            setFocusVisible(false);
          }}
          onFocus={() => {
            setFocusedSegment("hours");
            setFocusVisible(shouldShowFocusRing());
          }}
          onKeyDown={(event) => {
            handleSegmentKeyDown("hours", event);
          }}
          onLostPointerCapture={hoursScrub.handlers.onLostPointerCapture}
          onPointerCancel={hoursScrub.handlers.onPointerCancel}
          onPointerDown={hoursScrub.handlers.onPointerDown}
          onPointerMove={hoursScrub.handlers.onPointerMove}
          onPointerUp={hoursScrub.handlers.onPointerUp}
          onWheel={(event) => {
            if (!scrubbingEnabled || focusedSegment !== "hours") {
              return;
            }
            event.preventDefault();
            stepHours(event.deltaY < 0 ? 1 : -1);
          }}
          ref={(node) => {
            segmentRefs.current.hours = node;
          }}
          role="spinbutton"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minWidth: 44,
            height: 36,
            borderRadius: tokens.radii.sm,
            backgroundColor:
              focusedSegment === "hours"
                ? schemeTokens.ramps[tone].step3
                : schemeTokens.ramps.neutral.step3,
            boxShadow:
              focusedSegment === "hours" && focusVisible
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
            outline: "none",
            overflow: "hidden",
            fontSize: tokens.typography.lg.fontSize,
            fontVariantNumeric: "tabular-nums",
            fontWeight: semiboldWeight,
            cursor: scrubbingEnabled ? "ns-resize" : undefined,
            touchAction: scrubbingEnabled ? "none" : undefined,
            userSelect: "none",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tabIndex={isDisabled ? -1 : 0}
          testId={prefix !== undefined ? `${prefix}hours` : undefined}
        >
          <Box
            key={`h-${String(displayHour)}`}
            style={{
              display: "inline-flex",
              animation: (() => {
                if (reducedMotion || rollDirection.hours === null) {
                  return undefined;
                }
                return rollDirection.hours === "up"
                  ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
              })(),
            }}
          >
            <TextPrimitive as="span">{formatTimeSegment(displayHour)}</TextPrimitive>
          </Box>
        </Box>
        <TimeStepButton
          ariaLabel="Decrement hours"
          disabled={isDisabled}
          hoverBackgroundColor={stepHoverBg}
          hoverColor={stepHoverColor}
          iconName="chevron-down"
          onHoldEnd={hoursScrub.stopHoldRepeat}
          onHoldStart={() => {
            hoursScrub.startHoldRepeat(() => {
              stepFnsRef.current.stepHours(-1);
            });
          }}
          onPress={() => {
            stepHours(-1);
          }}
          pressOpacity={config.interaction.press.opacity}
          pressScale={config.interaction.press.scale}
          reducedMotion={reducedMotion}
          style={stepButtonStyle}
          testId={prefix !== undefined ? `${prefix}hours-dec` : undefined}
        />
      </Box>

      <TextPrimitive
        as="span"
        style={{
          fontSize: tokens.typography.lg.fontSize,
          fontWeight: semiboldWeight,
          color: schemeTokens.foregroundMuted,
        }}
      >
        :
      </TextPrimitive>

      <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
        <TimeStepButton
          ariaLabel="Increment minutes"
          disabled={isDisabled}
          hoverBackgroundColor={stepHoverBg}
          hoverColor={stepHoverColor}
          iconName="chevron-up"
          onHoldEnd={minutesScrub.stopHoldRepeat}
          onHoldStart={() => {
            minutesScrub.startHoldRepeat(() => {
              stepFnsRef.current.stepMinutes(minuteStep);
            });
          }}
          onPress={() => {
            stepMinutes(minuteStep);
          }}
          pressOpacity={config.interaction.press.opacity}
          pressScale={config.interaction.press.scale}
          reducedMotion={reducedMotion}
          style={stepButtonStyle}
          testId={prefix !== undefined ? `${prefix}minutes-inc` : undefined}
        />
        <Box
          ariaLabel="Minutes"
          ariaValueMax={59}
          ariaValueMin={0}
          ariaValueNow={minutes}
          onBlur={() => {
            setFocusedSegment((prev) => (prev === "minutes" ? null : prev));
            setFocusVisible(false);
          }}
          onFocus={() => {
            setFocusedSegment("minutes");
            setFocusVisible(shouldShowFocusRing());
          }}
          onKeyDown={(event) => {
            handleSegmentKeyDown("minutes", event);
          }}
          onLostPointerCapture={minutesScrub.handlers.onLostPointerCapture}
          onPointerCancel={minutesScrub.handlers.onPointerCancel}
          onPointerDown={minutesScrub.handlers.onPointerDown}
          onPointerMove={minutesScrub.handlers.onPointerMove}
          onPointerUp={minutesScrub.handlers.onPointerUp}
          onWheel={(event) => {
            if (!scrubbingEnabled || focusedSegment !== "minutes") {
              return;
            }
            event.preventDefault();
            stepMinutes(event.deltaY < 0 ? minuteStep : -minuteStep);
          }}
          ref={(node) => {
            segmentRefs.current.minutes = node;
          }}
          role="spinbutton"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minWidth: 44,
            height: 36,
            borderRadius: tokens.radii.sm,
            backgroundColor:
              focusedSegment === "minutes"
                ? schemeTokens.ramps[tone].step3
                : schemeTokens.ramps.neutral.step3,
            boxShadow:
              focusedSegment === "minutes" && focusVisible
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
            outline: "none",
            overflow: "hidden",
            fontSize: tokens.typography.lg.fontSize,
            fontVariantNumeric: "tabular-nums",
            fontWeight: semiboldWeight,
            cursor: scrubbingEnabled ? "ns-resize" : undefined,
            touchAction: scrubbingEnabled ? "none" : undefined,
            userSelect: "none",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tabIndex={isDisabled ? -1 : 0}
          testId={prefix !== undefined ? `${prefix}minutes` : undefined}
        >
          <Box
            key={`m-${String(minutes)}`}
            style={{
              display: "inline-flex",
              animation: (() => {
                if (reducedMotion || rollDirection.minutes === null) {
                  return undefined;
                }
                return rollDirection.minutes === "up"
                  ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
              })(),
            }}
          >
            <TextPrimitive as="span">{formatTimeSegment(minutes)}</TextPrimitive>
          </Box>
        </Box>
        <TimeStepButton
          ariaLabel="Decrement minutes"
          disabled={isDisabled}
          hoverBackgroundColor={stepHoverBg}
          hoverColor={stepHoverColor}
          iconName="chevron-down"
          onHoldEnd={minutesScrub.stopHoldRepeat}
          onHoldStart={() => {
            minutesScrub.startHoldRepeat(() => {
              stepFnsRef.current.stepMinutes(-minuteStep);
            });
          }}
          onPress={() => {
            stepMinutes(-minuteStep);
          }}
          pressOpacity={config.interaction.press.opacity}
          pressScale={config.interaction.press.scale}
          reducedMotion={reducedMotion}
          style={stepButtonStyle}
          testId={prefix !== undefined ? `${prefix}minutes-dec` : undefined}
        />
      </Box>

      {showSeconds ? (
        <>
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.lg.fontSize,
              fontWeight: semiboldWeight,
              color: schemeTokens.foregroundMuted,
            }}
          >
            :
          </TextPrimitive>
          <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <TimeStepButton
              ariaLabel="Increment seconds"
              disabled={isDisabled}
              hoverBackgroundColor={stepHoverBg}
              hoverColor={stepHoverColor}
              iconName="chevron-up"
              onHoldEnd={secondsScrub.stopHoldRepeat}
              onHoldStart={() => {
                secondsScrub.startHoldRepeat(() => {
                  stepFnsRef.current.stepSeconds(secondStep);
                });
              }}
              onPress={() => {
                stepSeconds(secondStep);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={stepButtonStyle}
              testId={prefix !== undefined ? `${prefix}seconds-inc` : undefined}
            />
            <Box
              ariaLabel="Seconds"
              ariaValueMax={59}
              ariaValueMin={0}
              ariaValueNow={seconds}
              onBlur={() => {
                setFocusedSegment((prev) => (prev === "seconds" ? null : prev));
                setFocusVisible(false);
              }}
              onFocus={() => {
                setFocusedSegment("seconds");
                setFocusVisible(shouldShowFocusRing());
              }}
              onKeyDown={(event) => {
                handleSegmentKeyDown("seconds", event);
              }}
              onLostPointerCapture={secondsScrub.handlers.onLostPointerCapture}
              onPointerCancel={secondsScrub.handlers.onPointerCancel}
              onPointerDown={secondsScrub.handlers.onPointerDown}
              onPointerMove={secondsScrub.handlers.onPointerMove}
              onPointerUp={secondsScrub.handlers.onPointerUp}
              onWheel={(event) => {
                if (!scrubbingEnabled || focusedSegment !== "seconds") {
                  return;
                }
                event.preventDefault();
                stepSeconds(event.deltaY < 0 ? secondStep : -secondStep);
              }}
              ref={(node) => {
                segmentRefs.current.seconds = node;
              }}
              role="spinbutton"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 44,
                height: 36,
                borderRadius: tokens.radii.sm,
                backgroundColor:
                  focusedSegment === "seconds"
                    ? schemeTokens.ramps[tone].step3
                    : schemeTokens.ramps.neutral.step3,
                boxShadow:
                  focusedSegment === "seconds" && focusVisible
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                outline: "none",
                overflow: "hidden",
                fontSize: tokens.typography.lg.fontSize,
                fontVariantNumeric: "tabular-nums",
                fontWeight: semiboldWeight,
                cursor: scrubbingEnabled ? "ns-resize" : undefined,
                touchAction: scrubbingEnabled ? "none" : undefined,
                userSelect: "none",
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={prefix !== undefined ? `${prefix}seconds` : undefined}
            >
              <Box
                key={`s-${String(seconds)}`}
                style={{
                  display: "inline-flex",
                  animation: (() => {
                    if (reducedMotion || rollDirection.seconds === null) {
                      return undefined;
                    }
                    return rollDirection.seconds === "up"
                      ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
                  })(),
                }}
              >
                <TextPrimitive as="span">{formatTimeSegment(seconds)}</TextPrimitive>
              </Box>
            </Box>
            <TimeStepButton
              ariaLabel="Decrement seconds"
              disabled={isDisabled}
              hoverBackgroundColor={stepHoverBg}
              hoverColor={stepHoverColor}
              iconName="chevron-down"
              onHoldEnd={secondsScrub.stopHoldRepeat}
              onHoldStart={() => {
                secondsScrub.startHoldRepeat(() => {
                  stepFnsRef.current.stepSeconds(-secondStep);
                });
              }}
              onPress={() => {
                stepSeconds(-secondStep);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={stepButtonStyle}
              testId={prefix !== undefined ? `${prefix}seconds-dec` : undefined}
            />
          </Box>
        </>
      ) : null}

      {hourFormat === "12" ? (
        <TimePeriodSwitch
          activeBackgroundColor={schemeTokens.ramps[tone].step9}
          activeColor={schemeTokens.ramps[tone].onSolid}
          borderRadius={tokens.radii.sm}
          disabled={isDisabled}
          fontSize={tokens.typography.sm.fontSize}
          isPm={isPm}
          mutedColor={schemeTokens.foregroundMuted}
          onSelectPeriod={setPeriod}
          paddingInline={tokens.spacing["1.5"] ?? 6}
          reducedMotion={reducedMotion}
          testId={prefix !== undefined ? `${prefix}period` : undefined}
          trackBackgroundColor={schemeTokens.ramps.neutral.step3}
        />
      ) : null}
    </SurfaceFrame>
  );
}
