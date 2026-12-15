import { useCallback, useContext, useMemo, useRef, useState } from "react";

import {
  MotionView,
  useHaptics,
  usePressMotion,
  useReducedMotion,
  useSlidingIndicator,
} from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { formatTimeSegment } from "../utils/format-time-segment.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { TimePickerProps } from "../types/time-picker-props.js";
import type { TimeValue } from "../types/time-value.js";

type TimeSegment = "hours" | "minutes" | "seconds";

function focusSegmentNode(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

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
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
}

function TimeStepButton(btnProps: TimeStepButtonProps): ReactElement {
  const {
    ariaLabel,
    disabled,
    iconName,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onPress,
  } = btnProps;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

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
        }}
        onPress={onPress}
        onPressIn={() => {
          if (!disabled) {
            setPressed(true);
          }
        }}
        onPressOut={() => {
          setPressed(false);
        }}
        style={{
          ...style,
          cursor: disabled ? "not-allowed" : "pointer",
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <StructuralIcon name={iconName} size={14} />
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
  readonly onToggle: () => void;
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
    onToggle,
  } = btnProps;

  const containerRef = useRef<unknown>(null);
  const [activeEl, setActiveEl] = useState<unknown>(null);
  const indicator = useSlidingIndicator({ containerRef, activeElement: activeEl, reducedMotion });

  const handleSelectPeriod = useCallback(
    (targetPm: boolean): void => {
      if (disabled) {
        return;
      }
      if (targetPm === isPm) {
        onToggle();
        return;
      }
      onToggle();
    },
    [disabled, isPm, onToggle],
  );

  return (
    <Box
      ariaLabel="Period AM or PM"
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
      }}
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
            ariaLabel={isSelected ? "Toggle AM or PM" : `Select ${periodLabel}`}
            ariaPressed={isSelected}
            disabled={disabled}
            key={periodLabel}
            onPress={() => {
              handleSelectPeriod(optionIsPm);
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
              fontWeight: 600,
              cursor: disabled ? "not-allowed" : "pointer",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testId={isSelected ? testId : undefined}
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
  const haptics = useHaptics(config.interaction.haptics);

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
      haptics.trigger("selection");
      setInternalTime(normalized);
      if (onChange !== undefined) {
        onChange(normalized);
      }
    },
    [isDisabled, haptics, onChange],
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

  const togglePeriod = useCallback((): void => {
    const nextHours = hours >= 12 ? hours - 12 : hours + 12;
    commitTime({ hours: nextHours, minutes, seconds });
  }, [commitTime, hours, minutes, seconds]);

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
          const delta = event.key === "ArrowRight" ? 1 : -1;
          const nextIdx = (currentIdx + delta + orderedSegments.length) % orderedSegments.length;
          const nextSegment = orderedSegments[nextIdx];
          if (nextSegment !== undefined) {
            event.preventDefault();
            focusSegmentNode(segmentRefs.current[nextSegment]);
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
      emphasis={emphasis}
      id={props.id ?? formField?.fieldId}
      padding={tokens.spacing["2.5"] ?? 10}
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
          iconName="chevron-up"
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
          onBlur={() => {
            setFocusedSegment((prev) => (prev === "hours" ? null : prev));
          }}
          onFocus={() => {
            setFocusedSegment("hours");
          }}
          onKeyDown={(event) => {
            handleSegmentKeyDown("hours", event);
          }}
          ref={(node) => {
            segmentRefs.current.hours = node;
          }}
          role="spinbutton"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minWidth: 40,
            height: 36,
            borderRadius: tokens.radii.sm,
            backgroundColor:
              focusedSegment === "hours"
                ? schemeTokens.ramps[tone].step3
                : schemeTokens.ramps.neutral.step3,
            boxShadow:
              focusedSegment === "hours"
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
            outline: "none",
            overflow: "hidden",
            fontSize: tokens.typography.lg.fontSize,
            fontWeight: 600,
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
          iconName="chevron-down"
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
          fontWeight: 600,
          color: schemeTokens.foregroundMuted,
        }}
      >
        :
      </TextPrimitive>

      <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
        <TimeStepButton
          ariaLabel="Increment minutes"
          disabled={isDisabled}
          iconName="chevron-up"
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
          }}
          onFocus={() => {
            setFocusedSegment("minutes");
          }}
          onKeyDown={(event) => {
            handleSegmentKeyDown("minutes", event);
          }}
          ref={(node) => {
            segmentRefs.current.minutes = node;
          }}
          role="spinbutton"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minWidth: 40,
            height: 36,
            borderRadius: tokens.radii.sm,
            backgroundColor:
              focusedSegment === "minutes"
                ? schemeTokens.ramps[tone].step3
                : schemeTokens.ramps.neutral.step3,
            boxShadow:
              focusedSegment === "minutes"
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
            outline: "none",
            overflow: "hidden",
            fontSize: tokens.typography.lg.fontSize,
            fontWeight: 600,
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
          iconName="chevron-down"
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
              fontWeight: 600,
              color: schemeTokens.foregroundMuted,
            }}
          >
            :
          </TextPrimitive>
          <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <TimeStepButton
              ariaLabel="Increment seconds"
              disabled={isDisabled}
              iconName="chevron-up"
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
              }}
              onFocus={() => {
                setFocusedSegment("seconds");
              }}
              onKeyDown={(event) => {
                handleSegmentKeyDown("seconds", event);
              }}
              ref={(node) => {
                segmentRefs.current.seconds = node;
              }}
              role="spinbutton"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minWidth: 40,
                height: 36,
                borderRadius: tokens.radii.sm,
                backgroundColor:
                  focusedSegment === "seconds"
                    ? schemeTokens.ramps[tone].step3
                    : schemeTokens.ramps.neutral.step3,
                boxShadow:
                  focusedSegment === "seconds"
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                outline: "none",
                overflow: "hidden",
                fontSize: tokens.typography.lg.fontSize,
                fontWeight: 600,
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
              iconName="chevron-down"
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
          onToggle={togglePeriod}
          paddingInline={tokens.spacing["1.5"] ?? 6}
          reducedMotion={reducedMotion}
          testId={prefix !== undefined ? `${prefix}period` : undefined}
          trackBackgroundColor={schemeTokens.ramps.neutral.step3}
        />
      ) : null}
    </SurfaceFrame>
  );
}
