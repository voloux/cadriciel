import { useCallback, useMemo, useRef, useState } from "react";

import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useBreakpoint,
  useColorScheme,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Calendar } from "../../calendar/components/calendar.js";
import { calendarMonthNames } from "../../calendar/constants/calendar-month-names.js";
import { formatIsoDate } from "../../calendar/utils/format-iso-date.js";
import { parseIsoDate } from "../../calendar/utils/parse-iso-date.js";
import { buildDefaultRangePresets } from "../utils/build-default-range-presets.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CalendarView } from "../../calendar/types/calendar-view.js";
import type { DateRangePickerProps } from "../types/date-range-picker-props.js";
import type { DateRangePreset } from "../types/date-range-preset.js";
import type { DateRangeValue } from "../types/date-range-value.js";

function resolveTodayIso(referenceDate: string | undefined): string {
  if (referenceDate !== undefined && parseIsoDate(referenceDate) !== null) {
    return referenceDate;
  }
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function nextCalendarView(view: CalendarView): CalendarView {
  if (view === "month") {
    return "year";
  }
  if (view === "year") {
    return "decade";
  }
  return "month";
}

function formatHeaderTitle(year: number, month: number, view: CalendarView): string {
  if (view === "year") {
    return String(year);
  }
  if (view === "decade") {
    const start = Math.floor(year / 10) * 10;
    return `${String(start)}–${String(start + 9)}`;
  }
  return `${calendarMonthNames[month] ?? ""} ${String(year)}`;
}

function resolveAnchorYearMonth(
  range: DateRangeValue,
  referenceDate: string | undefined,
): { readonly year: number; readonly month: number } {
  const fromStart = parseIsoDate(range.start);
  if (fromStart !== null) {
    return { year: fromStart.year, month: fromStart.month };
  }
  const fromRef = parseIsoDate(referenceDate);
  if (fromRef !== null) {
    return { year: fromRef.year, month: fromRef.month };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

interface RangeActionButtonProps {
  readonly label: string;
  readonly ariaLabel?: string | undefined;
  readonly ariaPressed?: boolean | undefined;
  readonly disabled: boolean;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onBlur?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onHoverIn?: (() => void) | undefined;
  readonly onHoverOut?: (() => void) | undefined;
  readonly onPress: () => void;
}

function RangeActionButton(btnProps: RangeActionButtonProps): ReactElement {
  const {
    label,
    ariaLabel,
    ariaPressed,
    disabled,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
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
        ariaPressed={ariaPressed}
        disabled={disabled}
        onBlur={onBlur}
        onFocus={onFocus}
        onHoverIn={() => {
          if (!disabled) {
            setHovered(true);
            onHoverIn?.();
          }
        }}
        onHoverOut={() => {
          setHovered(false);
          setPressed(false);
          onHoverOut?.();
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
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <TextPrimitive as="span">{label}</TextPrimitive>
      </PressablePrimitive>
    </MotionView>
  );
}

interface RangeHeaderButtonProps {
  readonly ariaLabel: string;
  readonly hitSlop?: number | undefined;
  readonly disabled: boolean;
  readonly style: PrimitiveStyle;
  readonly testId?: string | undefined;
  readonly pressScale: number;
  readonly pressOpacity: number;
  readonly reducedMotion: boolean;
  readonly onBlur: () => void;
  readonly onFocus: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onPress: () => void;
  readonly children: ReactNode;
}

function RangeHeaderButton(btnProps: RangeHeaderButtonProps): ReactElement {
  const {
    ariaLabel,
    hitSlop,
    disabled,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
    onPress,
    children,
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
      style={{ display: "inline-flex", justifyContent: "center" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaLabel={ariaLabel}
        disabled={disabled}
        hitSlop={hitSlop}
        onBlur={onBlur}
        onFocus={onFocus}
        onHoverIn={() => {
          if (!disabled) {
            setHovered(true);
            onHoverIn();
          }
        }}
        onHoverOut={() => {
          setHovered(false);
          setPressed(false);
          onHoverOut();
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
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        {children}
      </PressablePrimitive>
    </MotionView>
  );
}

export function DateRangePicker(props: DateRangePickerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();

  const tone = props.tone ?? "brand";
  const isDisabled = props.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isNonInteractive = isDisabled || isReadOnly;

  const isControlled = props.value !== undefined;
  const [uncontrolledRange, setUncontrolledRange] = useState<DateRangeValue>(
    props.defaultValue ?? { start: null, end: null },
  );
  const currentRange = isControlled
    ? (props.value ?? { start: null, end: null })
    : uncontrolledRange;

  const initialYm = resolveAnchorYearMonth(currentRange, props.referenceDate);
  const [leftYear, setLeftYear] = useState<number>(initialYm.year);
  const [leftMonth, setLeftMonth] = useState<number>(initialYm.month);
  const [leftView, setLeftView] = useState<CalendarView>("month");
  const [rightView, setRightView] = useState<CalendarView>("month");
  const [navDirection, setNavDirection] = useState<"left" | "right" | null>(null);
  const [navEpoch, setNavEpoch] = useState(0);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [dragPreview, setDragPreview] = useState<{
    readonly start: string;
    readonly end: string;
  } | null>(null);
  const dragAnchorRef = useRef<string | null>(null);
  const dragCurrentRef = useRef<string | null>(null);
  const suppressNextSelectRef = useRef<boolean>(false);
  const [navHovered, setNavHovered] = useState<
    "prev" | "next" | "left-title" | "right-title" | "today" | "clear" | null
  >(null);
  const [navFocused, setNavFocused] = useState<
    "prev" | "next" | "left-title" | "right-title" | "today" | "clear" | null
  >(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const breakpoint = useBreakpoint();
  const isCompact = breakpoint.width > 0 && breakpoint.isBelow("md");
  const todayIso = useMemo(() => resolveTodayIso(props.referenceDate), [props.referenceDate]);

  const rightDate = new Date(Date.UTC(leftYear, leftMonth + 1, 1));
  const rightYear = rightDate.getUTCFullYear();
  const rightMonth = rightDate.getUTCMonth();

  const presets = useMemo(
    () => props.presets ?? buildDefaultRangePresets(props.referenceDate),
    [props.presets, props.referenceDate],
  );

  const { onChange, minDate, maxDate } = props;

  const commitRange = useCallback(
    (nextRange: DateRangeValue): void => {
      if (!isControlled) {
        setUncontrolledRange(nextRange);
      }
      if (onChange !== undefined) {
        onChange(nextRange);
      }
    },
    [isControlled, onChange],
  );

  const handleShiftMonths = useCallback(
    (delta: -1 | 1): void => {
      if (isDisabled) {
        return;
      }
      tactile.trigger("impactLight");
      setNavDirection(delta === 1 ? "left" : "right");
      setNavEpoch((prev) => prev + 1);
      const shifted = new Date(Date.UTC(leftYear, leftMonth + delta, 1));
      setLeftYear(shifted.getUTCFullYear());
      setLeftMonth(shifted.getUTCMonth());
    },
    [isDisabled, tactile, leftYear, leftMonth],
  );

  const monthSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: !isDisabled && dragPreview === null,
    onSwipeCommit: (dir) => {
      handleShiftMonths(dir === -1 ? 1 : -1);
    },
  });

  const handleSelectDate = useCallback(
    (isoDate: string): void => {
      if (isNonInteractive) {
        return;
      }
      if (suppressNextSelectRef.current) {
        suppressNextSelectRef.current = false;
        return;
      }
      tactile.trigger("selection");
      if (currentRange.start === null || currentRange.end !== null) {
        commitRange({ start: isoDate, end: null });
        return;
      }
      if (isoDate < currentRange.start) {
        commitRange({ start: isoDate, end: currentRange.start });
        setHoverDate(null);
        return;
      }
      commitRange({ start: currentRange.start, end: isoDate });
      setHoverDate(null);
    },
    [isNonInteractive, tactile, currentRange.start, currentRange.end, commitRange],
  );

  const handleDayPointerDown = useCallback(
    (isoDate: string): void => {
      if (isNonInteractive) {
        return;
      }
      dragAnchorRef.current = isoDate;
      dragCurrentRef.current = isoDate;
      setDragPreview(null);
    },
    [isNonInteractive],
  );

  const handleDayPointerEnter = useCallback(
    (isoDate: string): void => {
      const anchor = dragAnchorRef.current;
      if (isNonInteractive || anchor === null || isoDate === dragCurrentRef.current) {
        return;
      }
      dragCurrentRef.current = isoDate;
      const start = isoDate < anchor ? isoDate : anchor;
      const end = isoDate < anchor ? anchor : isoDate;
      setDragPreview({ start, end });
      tactile.trigger("selection");
    },
    [isNonInteractive, tactile],
  );

  const handleDayPointerUp = useCallback(
    (isoDate: string): void => {
      const anchor = dragAnchorRef.current;
      dragAnchorRef.current = null;
      dragCurrentRef.current = null;
      setDragPreview(null);
      if (isNonInteractive || anchor === null || isoDate === anchor) {
        return;
      }
      suppressNextSelectRef.current = true;
      const start = isoDate < anchor ? isoDate : anchor;
      const end = isoDate < anchor ? anchor : isoDate;
      tactile.trigger("snap");
      commitRange({ start, end });
      setHoverDate(null);
    },
    [commitRange, isNonInteractive, tactile],
  );

  const handleSelectPreset = useCallback(
    (preset: DateRangePreset): void => {
      if (isNonInteractive) {
        return;
      }
      let start = preset.start <= preset.end ? preset.start : preset.end;
      let end = preset.start <= preset.end ? preset.end : preset.start;
      if (minDate !== undefined && start < minDate) {
        start = minDate;
      }
      if (maxDate !== undefined && end > maxDate) {
        end = maxDate;
      }
      if (start > end) {
        tactile.trigger("boundary");
        return;
      }
      tactile.trigger("selection");
      commitRange({ start, end });
      setHoverDate(null);
      const parsedStart = parseIsoDate(start);
      if (parsedStart !== null) {
        setLeftYear(parsedStart.year);
        setLeftMonth(parsedStart.month);
      }
    },
    [isNonInteractive, minDate, maxDate, tactile, commitRange],
  );

  const handleHoverDate = useCallback(
    (isoDate: string | null): void => {
      if (!isNonInteractive && currentRange.start !== null && currentRange.end === null) {
        setHoverDate(isoDate);
      } else {
        setHoverDate(null);
      }
    },
    [isNonInteractive, currentRange.start, currentRange.end],
  );

  const handleToday = useCallback((): void => {
    if (isNonInteractive) {
      return;
    }
    const parsed = parseIsoDate(todayIso);
    if (parsed !== null) {
      setLeftYear(parsed.year);
      setLeftMonth(parsed.month);
    }
    setLeftView("month");
    setRightView("month");
    setHoverDate(null);
    if (
      (minDate !== undefined && todayIso < minDate) ||
      (maxDate !== undefined && todayIso > maxDate)
    ) {
      tactile.trigger("boundary");
      return;
    }
    tactile.trigger("selection");
    commitRange({ start: todayIso, end: todayIso });
  }, [isNonInteractive, todayIso, minDate, maxDate, tactile, commitRange]);

  const handleClear = useCallback((): void => {
    if (isNonInteractive) {
      return;
    }
    setHoverDate(null);
    tactile.trigger("impactLight");
    commitRange({ start: null, end: null });
  }, [isNonInteractive, tactile, commitRange]);

  const handleLeftMonthChange = useCallback((nextYear: number, nextMonth: number): void => {
    setLeftYear(nextYear);
    setLeftMonth(nextMonth);
  }, []);

  const handleRightMonthChange = useCallback((nextYear: number, nextMonth: number): void => {
    const shifted = new Date(Date.UTC(nextYear, nextMonth - 1, 1));
    setLeftYear(shifted.getUTCFullYear());
    setLeftMonth(shifted.getUTCMonth());
  }, []);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: isCompact ? "column" : "row",
      gap: tokens.spacing["3"] ?? 12,
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontVariantNumeric: "tabular-nums",
      color: schemeTokens.foreground,
      boxSizing: "border-box",
      opacity: isDisabled ? 0.5 : 1,
      animation: reducedMotion
        ? undefined
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    isCompact,
    tokens.spacing,
    config.typography.fontFamily,
    config.typography.roles.ui,
    schemeTokens.foreground,
    isDisabled,
    reducedMotion,
    props.style,
  ]);

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const navHitSlop = Math.max(0, Math.ceil((config.geometry.touchTargetMin - 28) / 2));
  const regularWeight = resolveFontWeight(config.typography.weights.regular);
  const mediumWeight = resolveFontWeight(config.typography.weights.medium);
  const semiboldWeight = resolveFontWeight(config.typography.weights.semibold);
  const leftTitle = formatHeaderTitle(leftYear, leftMonth, leftView);
  const rightTitle = formatHeaderTitle(rightYear, rightMonth, rightView);
  const activeHover = currentRange.start !== null && currentRange.end === null ? hoverDate : null;

  return (
    <SurfaceFrame
      ariaLabel={props.ariaLabel ?? "Choose date range"}
      emphasis="outline"
      id={props.id}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      role="group"
      style={rootStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      {presets.length > 0 ? (
        <Box
          style={
            isCompact
              ? {
                  display: "flex",
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingBottom: tokens.spacing["2"] ?? 8,
                  borderWidth: 0,
                  borderBottomWidth: 1,
                  borderStyle: "solid",
                  borderBottomColor: schemeTokens.borderSubtle,
                }
              : {
                  display: "flex",
                  flexDirection: "column",
                  gap: tokens.spacing["1.5"] ?? 6,
                  paddingInlineEnd: tokens.spacing["3"] ?? 12,
                  borderWidth: 0,
                  borderInlineEndWidth: 1,
                  borderStyle: "solid",
                  borderInlineEndColor: schemeTokens.borderSubtle,
                  minWidth: 120,
                }
          }
          testId={prefix !== undefined ? `${prefix}presets` : undefined}
        >
          <TextPrimitive
            as="span"
            style={{
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.foregroundMuted,
              fontWeight: semiboldWeight,
              marginBottom: tokens.spacing["1"] ?? 4,
            }}
          >
            Presets
          </TextPrimitive>
          {presets.map((preset) => {
            const isSelected =
              currentRange.start === preset.start && currentRange.end === preset.end;
            return (
              <RangeActionButton
                ariaPressed={isSelected}
                disabled={isDisabled}
                key={preset.id}
                label={preset.label}
                onPress={() => {
                  handleSelectPreset(preset);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  display: "flex",
                  alignItems: "center",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1.5"] ?? 6,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: isSelected ? schemeTokens.ramps[tone].step3 : "transparent",
                  color: isSelected ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: isSelected ? semiboldWeight : regularWeight,
                  textAlign: "start",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  width: "100%",
                }}
                testId={prefix !== undefined ? `${prefix}preset-${preset.id}` : undefined}
              />
            );
          })}
        </Box>
      ) : null}

      <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["2"] ?? 8 }}>
        <Box
          style={{
            display: "grid",
            gridTemplateColumns: isCompact ? "1fr" : "1fr 1fr",
            alignItems: "center",
            gap: tokens.spacing["3"] ?? 12,
          }}
        >
          <Box
            style={{ display: "grid", gridTemplateColumns: "28px 1fr 28px", alignItems: "center" }}
          >
            <RangeHeaderButton
              ariaLabel="Previous month"
              disabled={isDisabled}
              hitSlop={navHitSlop}
              onBlur={() => {
                setNavFocused((prev) => (prev === "prev" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setNavFocused("prev");
                }
              }}
              onHoverIn={() => {
                setNavHovered("prev");
              }}
              onHoverOut={() => {
                setNavHovered((prev) => (prev === "prev" ? null : prev));
              }}
              onPress={() => {
                handleShiftMonths(-1);
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 28,
                height: 28,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor:
                  navHovered === "prev" ? schemeTokens.ramps.neutral.step3 : "transparent",
                boxShadow:
                  navFocused === "prev"
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
                color: schemeTokens.foreground,
              }}
              testId={prefix !== undefined ? `${prefix}prev` : undefined}
            >
              <Icon mirrorInRtl name="chevron-left" size={16} />
            </RangeHeaderButton>

            <RangeHeaderButton
              ariaLabel={`Switch left calendar view from ${leftView}`}
              disabled={isDisabled}
              onBlur={() => {
                setNavFocused((prev) => (prev === "left-title" ? null : prev));
              }}
              onFocus={() => {
                if (shouldShowFocusRing()) {
                  setNavFocused("left-title");
                }
              }}
              onHoverIn={() => {
                setNavHovered("left-title");
              }}
              onHoverOut={() => {
                setNavHovered((prev) => (prev === "left-title" ? null : prev));
              }}
              onPress={() => {
                tactile.trigger("impactLight");
                setNavDirection(null);
                setLeftView((prev) => nextCalendarView(prev));
              }}
              pressOpacity={config.interaction.press.opacity}
              pressScale={config.interaction.press.scale}
              reducedMotion={reducedMotion}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                borderRadius: tokens.radii.sm,
                borderWidth: 0,
                backgroundColor:
                  navHovered === "left-title" ? schemeTokens.ramps.neutral.step3 : "transparent",
                boxShadow:
                  navFocused === "left-title"
                    ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                    : undefined,
                outline: "none",
                cursor: isDisabled ? "not-allowed" : "pointer",
                color: schemeTokens.foreground,
                fontSize: tokens.typography.sm.fontSize,
                fontWeight: semiboldWeight,
              }}
              testId={prefix !== undefined ? `${prefix}left-title` : undefined}
            >
              <TextPrimitive as="span">{leftTitle}</TextPrimitive>
              <Box
                ariaHidden
                as="span"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: leftView === "decade" ? "rotate(180deg)" : "rotate(0deg)",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={14} />
              </Box>
            </RangeHeaderButton>

            {isCompact ? (
              <RangeHeaderButton
                ariaLabel="Next month"
                disabled={isDisabled}
                hitSlop={navHitSlop}
                onBlur={() => {
                  setNavFocused((prev) => (prev === "next" ? null : prev));
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    setNavFocused("next");
                  }
                }}
                onHoverIn={() => {
                  setNavHovered("next");
                }}
                onHoverOut={() => {
                  setNavHovered((prev) => (prev === "next" ? null : prev));
                }}
                onPress={() => {
                  handleShiftMonths(1);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 28,
                  height: 28,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor:
                    navHovered === "next" ? schemeTokens.ramps.neutral.step3 : "transparent",
                  boxShadow:
                    navFocused === "next"
                      ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                      : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  color: schemeTokens.foreground,
                }}
                testId={prefix !== undefined ? `${prefix}next` : undefined}
              >
                <Icon mirrorInRtl name="chevron-right" size={16} />
              </RangeHeaderButton>
            ) : (
              <Box ariaHidden style={{ width: 28, height: 28 }} />
            )}
          </Box>

          {isCompact ? null : (
            <Box
              style={{
                display: "grid",
                gridTemplateColumns: "28px 1fr 28px",
                alignItems: "center",
              }}
            >
              <Box ariaHidden style={{ width: 28, height: 28 }} />

              <RangeHeaderButton
                ariaLabel={`Switch right calendar view from ${rightView}`}
                disabled={isDisabled}
                onBlur={() => {
                  setNavFocused((prev) => (prev === "right-title" ? null : prev));
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    setNavFocused("right-title");
                  }
                }}
                onHoverIn={() => {
                  setNavHovered("right-title");
                }}
                onHoverOut={() => {
                  setNavHovered((prev) => (prev === "right-title" ? null : prev));
                }}
                onPress={() => {
                  tactile.trigger("impactLight");
                  setNavDirection(null);
                  setRightView((prev) => nextCalendarView(prev));
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor:
                    navHovered === "right-title" ? schemeTokens.ramps.neutral.step3 : "transparent",
                  boxShadow:
                    navFocused === "right-title"
                      ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                      : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  color: schemeTokens.foreground,
                  fontSize: tokens.typography.sm.fontSize,
                  fontWeight: semiboldWeight,
                }}
                testId={prefix !== undefined ? `${prefix}right-title` : undefined}
              >
                <TextPrimitive as="span">{rightTitle}</TextPrimitive>
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: rightView === "decade" ? "rotate(180deg)" : "rotate(0deg)",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={14} />
                </Box>
              </RangeHeaderButton>

              <RangeHeaderButton
                ariaLabel="Next month"
                disabled={isDisabled}
                hitSlop={navHitSlop}
                onBlur={() => {
                  setNavFocused((prev) => (prev === "next" ? null : prev));
                }}
                onFocus={() => {
                  if (shouldShowFocusRing()) {
                    setNavFocused("next");
                  }
                }}
                onHoverIn={() => {
                  setNavHovered("next");
                }}
                onHoverOut={() => {
                  setNavHovered((prev) => (prev === "next" ? null : prev));
                }}
                onPress={() => {
                  handleShiftMonths(1);
                }}
                pressOpacity={config.interaction.press.opacity}
                pressScale={config.interaction.press.scale}
                reducedMotion={reducedMotion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 28,
                  height: 28,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor:
                    navHovered === "next" ? schemeTokens.ramps.neutral.step3 : "transparent",
                  boxShadow:
                    navFocused === "next"
                      ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                      : undefined,
                  outline: "none",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                  color: schemeTokens.foreground,
                }}
                testId={prefix !== undefined ? `${prefix}next` : undefined}
              >
                <Icon mirrorInRtl name="chevron-right" size={16} />
              </RangeHeaderButton>
            </Box>
          )}
        </Box>

        <Box
          key={`nav-${String(navEpoch)}`}
          onLostPointerCapture={monthSwipe.handlers.onLostPointerCapture}
          onPointerCancel={(event) => {
            monthSwipe.handlers.onPointerCancel(event);
            dragAnchorRef.current = null;
            dragCurrentRef.current = null;
            setDragPreview(null);
          }}
          onPointerDown={monthSwipe.handlers.onPointerDown}
          onPointerMove={monthSwipe.handlers.onPointerMove}
          onPointerUp={(event) => {
            monthSwipe.handlers.onPointerUp(event);
            if (dragAnchorRef.current !== null) {
              dragAnchorRef.current = null;
              dragCurrentRef.current = null;
              setDragPreview(null);
            }
          }}
          style={{
            display: "flex",
            flexDirection: "row",
            gap: tokens.spacing["3"] ?? 12,
            touchAction: "pan-y",
            transform:
              monthSwipe.offsetPx !== 0
                ? `translate3d(${String(Math.round(monthSwipe.offsetPx * 0.35))}px, 0, 0)`
                : undefined,
            animation: (() => {
              if (reducedMotion || navDirection === null) {
                return undefined;
              }
              return navDirection === "left"
                ? "vx-slide-left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : "vx-slide-right var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
            })(),
          }}
        >
          <Calendar
            disableSwipe
            embedded
            firstDayOfWeek={props.firstDayOfWeek}
            hideHeader
            hoverDate={activeHover}
            maxDate={props.maxDate}
            minDate={props.minDate}
            month={leftMonth}
            onDayPointerDown={handleDayPointerDown}
            onDayPointerEnter={handleDayPointerEnter}
            onDayPointerUp={handleDayPointerUp}
            onHoverDate={handleHoverDate}
            onMonthChange={handleLeftMonthChange}
            onSelectDate={handleSelectDate}
            onViewChange={setLeftView}
            rangeEnd={dragPreview !== null ? dragPreview.end : currentRange.end}
            rangeStart={dragPreview !== null ? dragPreview.start : currentRange.start}
            testId={prefix !== undefined ? `${prefix}left` : undefined}
            todayDate={todayIso}
            tone={tone}
            view={leftView}
            year={leftYear}
          />

          {isCompact ? null : (
            <Calendar
              disableSwipe
              embedded
              firstDayOfWeek={props.firstDayOfWeek}
              hideHeader
              hoverDate={activeHover}
              maxDate={props.maxDate}
              minDate={props.minDate}
              month={rightMonth}
              onDayPointerDown={handleDayPointerDown}
              onDayPointerEnter={handleDayPointerEnter}
              onDayPointerUp={handleDayPointerUp}
              onHoverDate={handleHoverDate}
              onMonthChange={handleRightMonthChange}
              onSelectDate={handleSelectDate}
              onViewChange={setRightView}
              rangeEnd={dragPreview !== null ? dragPreview.end : currentRange.end}
              rangeStart={dragPreview !== null ? dragPreview.start : currentRange.start}
              testId={prefix !== undefined ? `${prefix}right` : undefined}
              todayDate={todayIso}
              tone={tone}
              view={rightView}
              year={rightYear}
            />
          )}
        </Box>

        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: tokens.spacing["2"] ?? 8,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: "solid",
            borderTopColor: schemeTokens.borderSubtle,
          }}
        >
          <RangeActionButton
            ariaLabel="Jump to today"
            disabled={isDisabled}
            label="Today"
            onBlur={() => {
              setNavFocused((prev) => (prev === "today" ? null : prev));
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                setNavFocused("today");
              }
            }}
            onHoverIn={() => {
              if (!isDisabled) {
                setNavHovered("today");
              }
            }}
            onHoverOut={() => {
              setNavHovered((prev) => (prev === "today" ? null : prev));
            }}
            onPress={handleToday}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={{
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              backgroundColor:
                navHovered === "today"
                  ? schemeTokens.ramps[tone].step4
                  : schemeTokens.ramps[tone].step3,
              color: schemeTokens.ramps[tone].step11,
              boxShadow:
                navFocused === "today"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "pointer",
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: mediumWeight,
            }}
            testId={prefix !== undefined ? `${prefix}today` : undefined}
          />

          <RangeActionButton
            ariaLabel="Clear date range"
            disabled={isDisabled}
            label="Clear"
            onBlur={() => {
              setNavFocused((prev) => (prev === "clear" ? null : prev));
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                setNavFocused("clear");
              }
            }}
            onHoverIn={() => {
              if (!isDisabled) {
                setNavHovered("clear");
              }
            }}
            onHoverOut={() => {
              setNavHovered((prev) => (prev === "clear" ? null : prev));
            }}
            onPress={handleClear}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={{
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              backgroundColor:
                navHovered === "clear" ? schemeTokens.ramps.neutral.step3 : "transparent",
              color: schemeTokens.foregroundMuted,
              boxShadow:
                navFocused === "clear"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              cursor: isDisabled ? "not-allowed" : "pointer",
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: mediumWeight,
            }}
            testId={prefix !== undefined ? `${prefix}clear` : undefined}
          />
        </Box>
      </Box>
    </SurfaceFrame>
  );
}
