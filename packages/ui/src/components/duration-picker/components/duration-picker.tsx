import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { formatAccessibleDuration } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useScrubDrag } from "../../../hooks/use-scrub-drag.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { formatTimeSegment } from "../../time-picker/utils/format-time-segment.js";
import { defaultDurationPresets } from "../constants/default-duration-presets.js";
import { decomposeDuration } from "../utils/decompose-duration.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { DurationPickerProps } from "../types/duration-picker-props.js";

type DurationSegment = "hours" | "minutes" | "seconds";

interface DurationKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface DurationStepButtonProps {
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

function DurationStepButton(btnProps: DurationStepButtonProps): ReactElement {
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

interface DurationPresetButtonProps {
  readonly label: string;
  readonly isSelected: boolean;
  readonly disabled: boolean;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onPress: () => void;
}

function DurationPresetButton(btnProps: DurationPresetButtonProps): ReactElement {
  const {
    label,
    isSelected,
    disabled,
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
        ariaPressed={isSelected}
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
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <TextPrimitive as="span">{label}</TextPrimitive>
      </PressablePrimitive>
    </MotionView>
  );
}

export function DurationPicker(props: DurationPickerProps): ReactElement {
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

  const isControlled = props.totalSeconds !== undefined;
  const [uncontrolledSeconds, setUncontrolledSeconds] = useState<number>(
    Math.max(0, props.defaultTotalSeconds ?? 0),
  );
  const [focusedSegment, setFocusedSegment] = useState<DurationSegment | null>(null);
  const [focusVisible, setFocusVisible] = useState(false);
  const [rollDirection, setRollDirection] = useState<"up" | "down" | null>(null);
  const segmentRefs = useRef<Partial<Record<DurationSegment, unknown>>>({});
  const digitBufferRef = useRef<{
    segment: DurationSegment | null;
    digits: string;
    timestamp: number;
  }>({ segment: null, digits: "", timestamp: 0 });
  const currentTotalSeconds = isControlled
    ? Math.max(0, props.totalSeconds ?? 0)
    : uncontrolledSeconds;

  const minSeconds = Math.max(0, props.minSeconds ?? 0);
  const maxSeconds = props.maxSeconds;
  const showSeconds = props.showSeconds !== false;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const emphasis = config.defaults.input.emphasis;
  const tone = props.tone ?? "brand";
  const presets = props.presets ?? defaultDurationPresets;

  const { onChange } = props;

  const commitSeconds = useCallback(
    (rawNext: number): void => {
      if (isDisabled) {
        return;
      }
      let clamped = Math.max(minSeconds, Math.round(rawNext));
      if (maxSeconds !== undefined) {
        clamped = Math.min(maxSeconds, clamped);
      }
      tactile.trigger("selection");
      if (!isControlled) {
        setUncontrolledSeconds(clamped);
      }
      if (onChange !== undefined) {
        onChange(clamped);
      }
    },
    [isDisabled, minSeconds, maxSeconds, tactile, isControlled, onChange],
  );

  const stepBy = useCallback(
    (deltaSeconds: number): void => {
      setRollDirection(deltaSeconds >= 0 ? "up" : "down");
      commitSeconds(currentTotalSeconds + deltaSeconds);
    },
    [commitSeconds, currentTotalSeconds],
  );

  const stepByRef = useRef(stepBy);
  useEffect(() => {
    stepByRef.current = stepBy;
  }, [stepBy]);

  const hoursScrub = useScrubDrag({
    axis: "vertical",
    value: currentTotalSeconds,
    min: minSeconds,
    max: maxSeconds,
    step: 3600,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextTotal) => {
      setRollDirection(nextTotal >= currentTotalSeconds ? "up" : "down");
      commitSeconds(nextTotal);
    },
  });

  const minutesScrub = useScrubDrag({
    axis: "vertical",
    value: currentTotalSeconds,
    min: minSeconds,
    max: maxSeconds,
    step: 60,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextTotal) => {
      setRollDirection(nextTotal >= currentTotalSeconds ? "up" : "down");
      commitSeconds(nextTotal);
    },
  });

  const secondsScrub = useScrubDrag({
    axis: "vertical",
    value: currentTotalSeconds,
    min: minSeconds,
    max: maxSeconds,
    step: 1,
    pixelsPerStep: 10,
    enabled: !isDisabled,
    onValueChange: (nextTotal) => {
      setRollDirection(nextTotal >= currentTotalSeconds ? "up" : "down");
      commitSeconds(nextTotal);
    },
  });

  const parts = useMemo(() => decomposeDuration(currentTotalSeconds), [currentTotalSeconds]);
  const orderedSegments = useMemo<readonly DurationSegment[]>(
    () => (showSeconds ? ["hours", "minutes", "seconds"] : ["hours", "minutes"]),
    [showSeconds],
  );

  const handleSegmentKeyDown = useCallback(
    (segment: DurationSegment, unitSeconds: number, event: DurationKeyEvent): void => {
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
          commitSeconds(parsed * 3600 + parts.minutes * 60 + parts.seconds);
        } else if (segment === "minutes") {
          commitSeconds(parts.hours * 3600 + Math.min(59, parsed) * 60 + parts.seconds);
        } else {
          commitSeconds(parts.hours * 3600 + parts.minutes * 60 + Math.min(59, parsed));
        }
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        stepBy(unitSeconds);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        stepBy(-unitSeconds);
      } else if (event.key === "Home") {
        event.preventDefault();
        commitSeconds(minSeconds);
      } else if (event.key === "End" && maxSeconds !== undefined) {
        event.preventDefault();
        commitSeconds(maxSeconds);
      }
    },
    [
      isDisabled,
      isRtl,
      orderedSegments,
      parts.hours,
      parts.minutes,
      parts.seconds,
      stepBy,
      commitSeconds,
      minSeconds,
      maxSeconds,
    ],
  );

  const accessibleSummary = useMemo(
    () => formatAccessibleDuration(currentTotalSeconds),
    [currentTotalSeconds],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "column",
      gap: tokens.spacing["2.5"] ?? 10,
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
    config.typography.fontFamily,
    config.typography.roles.ui,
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
  const regularWeight = resolveFontWeight(config.typography.weights.regular);
  const semiboldWeight = resolveFontWeight(config.typography.weights.semibold);
  const unitSuffixStyle: PrimitiveStyle = {
    color: schemeTokens.foregroundMuted,
    fontWeight: regularWeight,
    marginInlineStart: 2,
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
      ariaLabel={formField?.labelId !== undefined ? undefined : "Duration picker"}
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
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.spacing["2"] ?? 8,
          fontFamily: config.typography.fontFamily.mono.join(", "),
        }}
      >
        <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
          <DurationStepButton
            ariaLabel="Add 1 hour"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-up"
            onHoldEnd={hoursScrub.stopHoldRepeat}
            onHoldStart={() => {
              hoursScrub.startHoldRepeat(() => {
                stepByRef.current(3600);
              });
            }}
            onPress={() => {
              stepBy(3600);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}hours-inc` : undefined}
          />
          <Box
            ariaLabel="Hours"
            ariaValueMin={0}
            ariaValueNow={parts.hours}
            ariaValueText={accessibleSummary}
            onBlur={() => {
              setFocusedSegment((prev) => (prev === "hours" ? null : prev));
              setFocusVisible(false);
            }}
            onFocus={() => {
              setFocusedSegment("hours");
              setFocusVisible(shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              handleSegmentKeyDown("hours", 3600, event);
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
              stepBy(event.deltaY < 0 ? 3600 : -3600);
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
              fontSize: tokens.typography.md.fontSize,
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
              key={`dh-${String(parts.hours)}`}
              style={{
                display: "inline-flex",
                animation: (() => {
                  if (reducedMotion || rollDirection === null) {
                    return undefined;
                  }
                  return rollDirection === "up"
                    ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
                })(),
              }}
            >
              <TextPrimitive as="span">{formatTimeSegment(parts.hours)}</TextPrimitive>
              <TextPrimitive as="span" style={unitSuffixStyle}>
                h
              </TextPrimitive>
            </Box>
          </Box>
          <DurationStepButton
            ariaLabel="Subtract 1 hour"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-down"
            onHoldEnd={hoursScrub.stopHoldRepeat}
            onHoldStart={() => {
              hoursScrub.startHoldRepeat(() => {
                stepByRef.current(-3600);
              });
            }}
            onPress={() => {
              stepBy(-3600);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}hours-dec` : undefined}
          />
        </Box>

        <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
          <DurationStepButton
            ariaLabel="Add 1 minute"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-up"
            onHoldEnd={minutesScrub.stopHoldRepeat}
            onHoldStart={() => {
              minutesScrub.startHoldRepeat(() => {
                stepByRef.current(60);
              });
            }}
            onPress={() => {
              stepBy(60);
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
            ariaValueNow={parts.minutes}
            ariaValueText={accessibleSummary}
            onBlur={() => {
              setFocusedSegment((prev) => (prev === "minutes" ? null : prev));
              setFocusVisible(false);
            }}
            onFocus={() => {
              setFocusedSegment("minutes");
              setFocusVisible(shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              handleSegmentKeyDown("minutes", 60, event);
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
              stepBy(event.deltaY < 0 ? 60 : -60);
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
              fontSize: tokens.typography.md.fontSize,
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
              key={`dm-${String(parts.minutes)}`}
              style={{
                display: "inline-flex",
                animation: (() => {
                  if (reducedMotion || rollDirection === null) {
                    return undefined;
                  }
                  return rollDirection === "up"
                    ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
                })(),
              }}
            >
              <TextPrimitive as="span">{formatTimeSegment(parts.minutes)}</TextPrimitive>
              <TextPrimitive as="span" style={unitSuffixStyle}>
                m
              </TextPrimitive>
            </Box>
          </Box>
          <DurationStepButton
            ariaLabel="Subtract 1 minute"
            disabled={isDisabled}
            hoverBackgroundColor={stepHoverBg}
            hoverColor={stepHoverColor}
            iconName="chevron-down"
            onHoldEnd={minutesScrub.stopHoldRepeat}
            onHoldStart={() => {
              minutesScrub.startHoldRepeat(() => {
                stepByRef.current(-60);
              });
            }}
            onPress={() => {
              stepBy(-60);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={stepButtonStyle}
            testId={prefix !== undefined ? `${prefix}minutes-dec` : undefined}
          />
        </Box>

        {showSeconds ? (
          <Box style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <DurationStepButton
              ariaLabel="Add 1 second"
              disabled={isDisabled}
              hoverBackgroundColor={stepHoverBg}
              hoverColor={stepHoverColor}
              iconName="chevron-up"
              onHoldEnd={secondsScrub.stopHoldRepeat}
              onHoldStart={() => {
                secondsScrub.startHoldRepeat(() => {
                  stepByRef.current(1);
                });
              }}
              onPress={() => {
                stepBy(1);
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
              ariaValueNow={parts.seconds}
              ariaValueText={accessibleSummary}
              onBlur={() => {
                setFocusedSegment((prev) => (prev === "seconds" ? null : prev));
                setFocusVisible(false);
              }}
              onFocus={() => {
                setFocusedSegment("seconds");
                setFocusVisible(shouldShowFocusRing());
              }}
              onKeyDown={(event) => {
                handleSegmentKeyDown("seconds", 1, event);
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
                stepBy(event.deltaY < 0 ? 1 : -1);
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
                fontSize: tokens.typography.md.fontSize,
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
                key={`ds-${String(parts.seconds)}`}
                style={{
                  display: "inline-flex",
                  animation: (() => {
                    if (reducedMotion || rollDirection === null) {
                      return undefined;
                    }
                    return rollDirection === "up"
                      ? "vx-slide-up var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                      : "vx-slide-down var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
                  })(),
                }}
              >
                <TextPrimitive as="span">{formatTimeSegment(parts.seconds)}</TextPrimitive>
                <TextPrimitive as="span" style={unitSuffixStyle}>
                  s
                </TextPrimitive>
              </Box>
            </Box>
            <DurationStepButton
              ariaLabel="Subtract 1 second"
              disabled={isDisabled}
              hoverBackgroundColor={stepHoverBg}
              hoverColor={stepHoverColor}
              iconName="chevron-down"
              onHoldEnd={secondsScrub.stopHoldRepeat}
              onHoldStart={() => {
                secondsScrub.startHoldRepeat(() => {
                  stepByRef.current(-1);
                });
              }}
              onPress={() => {
                stepBy(-1);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={stepButtonStyle}
              testId={prefix !== undefined ? `${prefix}seconds-dec` : undefined}
            />
          </Box>
        ) : null}
      </Box>

      <TextPrimitive
        as="span"
        style={{ fontSize: tokens.typography.xs.fontSize, color: schemeTokens.foregroundMuted }}
        testId={prefix !== undefined ? `${prefix}summary` : undefined}
      >
        {accessibleSummary}
      </TextPrimitive>

      {presets.length > 0 ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing["1.5"] ?? 6,
          }}
          testId={prefix !== undefined ? `${prefix}presets` : undefined}
        >
          {presets.map((preset) => {
            const isSelected = currentTotalSeconds === preset.seconds;
            return (
              <DurationPresetButton
                disabled={isDisabled}
                isSelected={isSelected}
                key={preset.label}
                label={preset.label}
                onPress={() => {
                  commitSeconds(preset.seconds);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.full,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: isSelected
                    ? schemeTokens.ramps[tone].step9
                    : schemeTokens.borderSubtle,
                  backgroundColor: isSelected ? schemeTokens.ramps[tone].step3 : "transparent",
                  color: isSelected ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: isSelected ? semiboldWeight : regularWeight,
                }}
                testId={prefix !== undefined ? `${prefix}preset-${preset.label}` : undefined}
              />
            );
          })}
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
