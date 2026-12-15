import { useCallback, useContext, useMemo, useRef, useState } from "react";

import { formatAccessibleDuration } from "@voloux/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { formatTimeSegment } from "../../time-picker/utils/format-time-segment.js";
import { defaultDurationPresets } from "../constants/default-duration-presets.js";
import { decomposeDuration } from "../utils/decompose-duration.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { DurationPickerProps } from "../types/duration-picker-props.js";

type DurationSegment = "hours" | "minutes" | "seconds";

function focusSegmentNode(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

interface DurationKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface DurationStepButtonProps {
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

function DurationStepButton(btnProps: DurationStepButtonProps): ReactElement {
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
  const haptics = useHaptics(config.interaction.haptics);

  const isControlled = props.totalSeconds !== undefined;
  const [uncontrolledSeconds, setUncontrolledSeconds] = useState<number>(
    Math.max(0, props.defaultTotalSeconds ?? 0),
  );
  const [focusedSegment, setFocusedSegment] = useState<DurationSegment | null>(null);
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
      haptics.trigger("selection");
      if (!isControlled) {
        setUncontrolledSeconds(clamped);
      }
      if (onChange !== undefined) {
        onChange(clamped);
      }
    },
    [isDisabled, minSeconds, maxSeconds, haptics, isControlled, onChange],
  );

  const stepBy = useCallback(
    (deltaSeconds: number): void => {
      setRollDirection(deltaSeconds >= 0 ? "up" : "down");
      commitSeconds(currentTotalSeconds + deltaSeconds);
    },
    [commitSeconds, currentTotalSeconds],
  );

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
      }
    },
    [
      isDisabled,
      orderedSegments,
      parts.hours,
      parts.minutes,
      parts.seconds,
      stepBy,
      commitSeconds,
      minSeconds,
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
      fontFamily: config.typography.fontFamily.sans.join(", "),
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
    config.typography.fontFamily.sans,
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
    height: 22,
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
            iconName="chevron-up"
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
            }}
            onFocus={() => {
              setFocusedSegment("hours");
            }}
            onKeyDown={(event) => {
              handleSegmentKeyDown("hours", 3600, event);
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
                focusedSegment === "hours"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              overflow: "hidden",
              fontSize: tokens.typography.md.fontSize,
              fontWeight: 600,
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
              <TextPrimitive as="span">{`${formatTimeSegment(parts.hours)}h`}</TextPrimitive>
            </Box>
          </Box>
          <DurationStepButton
            ariaLabel="Subtract 1 hour"
            disabled={isDisabled}
            iconName="chevron-down"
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
            iconName="chevron-up"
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
            }}
            onFocus={() => {
              setFocusedSegment("minutes");
            }}
            onKeyDown={(event) => {
              handleSegmentKeyDown("minutes", 60, event);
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
                focusedSegment === "minutes"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              overflow: "hidden",
              fontSize: tokens.typography.md.fontSize,
              fontWeight: 600,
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
              <TextPrimitive as="span">{`${formatTimeSegment(parts.minutes)}m`}</TextPrimitive>
            </Box>
          </Box>
          <DurationStepButton
            ariaLabel="Subtract 1 minute"
            disabled={isDisabled}
            iconName="chevron-down"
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
              iconName="chevron-up"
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
              }}
              onFocus={() => {
                setFocusedSegment("seconds");
              }}
              onKeyDown={(event) => {
                handleSegmentKeyDown("seconds", 1, event);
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
                  focusedSegment === "seconds"
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                outline: "none",
                overflow: "hidden",
                fontSize: tokens.typography.md.fontSize,
                fontWeight: 600,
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
                <TextPrimitive as="span">{`${formatTimeSegment(parts.seconds)}s`}</TextPrimitive>
              </Box>
            </Box>
            <DurationStepButton
              ariaLabel="Subtract 1 second"
              disabled={isDisabled}
              iconName="chevron-down"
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
                  fontWeight: isSelected ? 600 : 400,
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
