import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createCalendarGrid } from "@voloux/ui/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { calendarMonthNames } from "../constants/calendar-month-names.js";
import { calendarWeekdayLabels } from "../constants/calendar-weekday-labels.js";
import { formatIsoDate } from "../utils/format-iso-date.js";
import { parseIsoDate } from "../utils/parse-iso-date.js";
import { shiftIsoDate } from "../utils/shift-iso-date.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CalendarEventMarker } from "../types/calendar-event-marker.js";
import type { CalendarProps } from "../types/calendar-props.js";
import type { CalendarView } from "../types/calendar-view.js";

interface CalendarKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

function resolveInitialYearMonth(
  propYear: number | undefined,
  propMonth: number | undefined,
  selectedIso: string | null,
  todayIso: string,
): { readonly year: number; readonly month: number } {
  if (propYear !== undefined && propMonth !== undefined) {
    return { year: propYear, month: propMonth };
  }
  const parsed = parseIsoDate(selectedIso) ?? parseIsoDate(todayIso);
  if (parsed !== null) {
    return { year: propYear ?? parsed.year, month: propMonth ?? parsed.month };
  }
  const now = new Date();
  return { year: propYear ?? now.getFullYear(), month: propMonth ?? now.getMonth() };
}

function resolveTodayIso(override: string | undefined): string {
  if (override !== undefined && parseIsoDate(override) !== null) {
    return override;
  }
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

interface CalendarHeaderButtonProps {
  readonly ariaLabel: string;
  readonly hitSlop?: number | undefined;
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

function CalendarHeaderButton(btnProps: CalendarHeaderButtonProps): ReactElement {
  const {
    ariaLabel,
    hitSlop,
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
    disabled: false,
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
        hitSlop={hitSlop}
        onBlur={onBlur}
        onFocus={onFocus}
        onHoverIn={() => {
          setHovered(true);
          onHoverIn();
        }}
        onHoverOut={() => {
          setHovered(false);
          setPressed(false);
          onHoverOut();
        }}
        onPress={onPress}
        onPressIn={() => {
          setPressed(true);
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

export function Calendar(props: CalendarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const tone = props.tone ?? "brand";
  const firstDayOfWeek = props.firstDayOfWeek ?? config.defaults.date.firstDayOfWeek;

  const isSelectedControlled = props.value !== undefined;
  const [uncontrolledSelected, setUncontrolledSelected] = useState<string | null>(
    props.defaultValue ?? null,
  );
  const selectedDate = isSelectedControlled ? (props.value ?? null) : uncontrolledSelected;

  const todayIso = useMemo(() => resolveTodayIso(props.todayDate), [props.todayDate]);
  const initialYm = resolveInitialYearMonth(props.year, props.month, selectedDate, todayIso);
  const [internalYear, setInternalYear] = useState<number>(initialYm.year);
  const [internalMonth, setInternalMonth] = useState<number>(initialYm.month);
  const activeYear = props.year ?? internalYear;
  const activeMonth = props.month ?? internalMonth;

  const isViewControlled = props.view !== undefined;
  const [internalView, setInternalView] = useState<CalendarView>(props.defaultView ?? "month");
  const activeView = isViewControlled ? (props.view ?? "month") : internalView;

  const [focusedIso, setFocusedIso] = useState<string>(
    selectedDate ?? formatIsoDate(activeYear, activeMonth, 1),
  );
  const [activeFocusIso, setActiveFocusIso] = useState<string | null>(null);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const [hoveredPeriodKey, setHoveredPeriodKey] = useState<string | null>(null);
  const [navHovered, setNavHovered] = useState<"prev" | "title" | "next" | "today" | null>(null);
  const [navFocused, setNavFocused] = useState<"prev" | "title" | "next" | "today" | null>(null);
  const [navDirection, setNavDirection] = useState<"left" | "right" | null>(null);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const navHitSlop = Math.max(0, Math.ceil((config.geometry.touchTargetMin - 32) / 2));
  const dayButtonRefs = useRef<Map<string, unknown>>(new Map());
  const pendingFocusIsoRef = useRef<string | null>(null);

  useEffect(() => {
    const targetIso = pendingFocusIsoRef.current;
    if (targetIso === null) {
      return;
    }
    const node = dayButtonRefs.current.get(targetIso);
    if (node !== undefined) {
      pendingFocusIsoRef.current = null;
      focusDomElement(node);
    }
  }, [activeYear, activeMonth, activeView, focusedIso]);

  const disabledSet = useMemo(
    () => new Set<string>(props.disabledDates ?? []),
    [props.disabledDates],
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<
      string,
      Array<{ readonly key: string; readonly marker: CalendarEventMarker }>
    >();
    if (props.events === undefined) {
      return map;
    }
    let counter = 0;
    for (const marker of props.events) {
      counter += 1;
      const entry = { key: `${marker.date}-${String(counter)}`, marker };
      const existing = map.get(marker.date);
      if (existing !== undefined) {
        existing.push(entry);
      } else {
        map.set(marker.date, [entry]);
      }
    }
    return map;
  }, [props.events]);

  const grid = useMemo(
    () =>
      createCalendarGrid({
        year: activeYear,
        month: activeMonth,
        view: activeView,
        firstDayOfWeek,
        rangeStart: props.rangeStart,
        rangeEnd: props.rangeEnd,
        hoverDate: props.hoverDate,
      }),
    [
      activeYear,
      activeMonth,
      activeView,
      firstDayOfWeek,
      props.rangeStart,
      props.rangeEnd,
      props.hoverDate,
    ],
  );

  const visibleDayIsoSet = useMemo(
    () =>
      activeView === "month" ? new Set(grid.cells.map((cell) => cell.isoDate)) : new Set<string>(),
    [activeView, grid.cells],
  );

  const [trackedSelectedDate, setTrackedSelectedDate] = useState<string | null>(selectedDate);
  if (trackedSelectedDate !== selectedDate) {
    setTrackedSelectedDate(selectedDate);
    const parsedSelected = parseIsoDate(selectedDate);
    if (selectedDate !== null && parsedSelected !== null) {
      setFocusedIso(selectedDate);
      if (!visibleDayIsoSet.has(selectedDate)) {
        setInternalYear(parsedSelected.year);
        setInternalMonth(parsedSelected.month);
      }
    }
  }

  let tabTargetIso = focusedIso;
  if (!visibleDayIsoSet.has(focusedIso)) {
    const activeMonthPrefix = formatIsoDate(activeYear, activeMonth, 1).slice(0, 8);
    if (selectedDate?.startsWith(activeMonthPrefix) === true) {
      tabTargetIso = selectedDate;
    } else if (todayIso.startsWith(activeMonthPrefix)) {
      tabTargetIso = todayIso;
    } else {
      tabTargetIso = formatIsoDate(activeYear, activeMonth, 1);
    }
  }

  const orderedWeekdays = useMemo(() => {
    const labels: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const label = calendarWeekdayLabels[(firstDayOfWeek + i) % 7];
      if (label !== undefined) {
        labels.push(label);
      }
    }
    return labels;
  }, [firstDayOfWeek]);

  const {
    onMonthChange,
    onViewChange,
    onSelectDate,
    onHoverDate,
    onDayPointerDown,
    onDayPointerEnter,
    onDayPointerUp,
    minDate,
    maxDate,
    isDateDisabled,
  } = props;

  const updateYearMonth = useCallback(
    (nextYear: number, nextMonth: number): void => {
      const normalized = new Date(Date.UTC(nextYear, nextMonth, 1));
      const y = normalized.getUTCFullYear();
      const m = normalized.getUTCMonth();
      if (props.year === undefined) {
        setInternalYear(y);
      }
      if (props.month === undefined) {
        setInternalMonth(m);
      }
      if (onMonthChange !== undefined) {
        onMonthChange(y, m);
      }
    },
    [props.year, props.month, onMonthChange],
  );

  const updateView = useCallback(
    (nextView: CalendarView): void => {
      setNavDirection(null);
      if (!isViewControlled) {
        setInternalView(nextView);
      }
      if (onViewChange !== undefined) {
        onViewChange(nextView);
      }
    },
    [isViewControlled, onViewChange],
  );

  const checkDisabled = useCallback(
    (isoDate: string): boolean => {
      if (minDate !== undefined && isoDate < minDate) {
        return true;
      }
      if (maxDate !== undefined && isoDate > maxDate) {
        return true;
      }
      if (disabledSet.has(isoDate)) {
        return true;
      }
      if (isDateDisabled?.(isoDate) === true) {
        return true;
      }
      return false;
    },
    [minDate, maxDate, disabledSet, isDateDisabled],
  );

  const selectDate = useCallback(
    (isoDate: string): void => {
      if (checkDisabled(isoDate)) {
        return;
      }
      haptics.trigger("selection");
      setFocusedIso(isoDate);
      if (!isSelectedControlled) {
        setUncontrolledSelected(isoDate);
      }
      if (onSelectDate !== undefined) {
        onSelectDate(isoDate);
      }
    },
    [checkDisabled, haptics, isSelectedControlled, onSelectDate],
  );

  const handleNavigate = useCallback(
    (direction: -1 | 1): void => {
      haptics.trigger("impactLight");
      setNavDirection(direction === 1 ? "left" : "right");
      if (activeView === "month") {
        updateYearMonth(activeYear, activeMonth + direction);
        return;
      }
      if (activeView === "year") {
        updateYearMonth(activeYear + direction, activeMonth);
        return;
      }
      updateYearMonth(activeYear + direction * 10, activeMonth);
    },
    [haptics, activeView, activeYear, activeMonth, updateYearMonth],
  );

  const handleDrillUp = useCallback((): void => {
    if (activeView === "month") {
      updateView("year");
      return;
    }
    if (activeView === "year") {
      updateView("decade");
      return;
    }
    updateView("month");
  }, [activeView, updateView]);

  const handleJumpToday = useCallback((): void => {
    const parsed = parseIsoDate(todayIso);
    if (parsed === null) {
      return;
    }
    const staysInPlace =
      activeView === "month" && parsed.year === activeYear && parsed.month === activeMonth;
    updateYearMonth(parsed.year, parsed.month);
    if (activeView !== "month") {
      updateView("month");
    }
    setFocusedIso(todayIso);
    const existingNode = dayButtonRefs.current.get(todayIso);
    if (existingNode !== undefined && staysInPlace) {
      focusDomElement(existingNode);
    } else {
      pendingFocusIsoRef.current = todayIso;
    }
    selectDate(todayIso);
  }, [todayIso, updateYearMonth, activeView, activeYear, activeMonth, updateView, selectDate]);

  const isRtl = config.layout.direction === "rtl";

  const monthSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: activeView === "month" && props.disableSwipe !== true,
    onSwipeCommit: (dir) => {
      handleNavigate(dir === -1 ? 1 : -1);
    },
  });

  const handleDayKeyDown = useCallback(
    (isoDate: string, event: CalendarKeyEvent): void => {
      const horizontalDayDelta = isRtl ? -1 : 1;
      let nextIso: string | null = null;
      if (event.key === "ArrowLeft") {
        nextIso = shiftIsoDate(isoDate, -horizontalDayDelta);
      } else if (event.key === "ArrowRight") {
        nextIso = shiftIsoDate(isoDate, horizontalDayDelta);
      } else if (event.key === "ArrowUp") {
        nextIso = shiftIsoDate(isoDate, -7);
      } else if (event.key === "ArrowDown") {
        nextIso = shiftIsoDate(isoDate, 7);
      } else if (event.key === "Home") {
        const parsed = parseIsoDate(isoDate);
        if (parsed !== null) {
          const dayOfWeek = new Date(Date.UTC(parsed.year, parsed.month, parsed.day)).getUTCDay();
          const offsetFromStart = (dayOfWeek - firstDayOfWeek + 7) % 7;
          nextIso = shiftIsoDate(isoDate, -offsetFromStart);
        }
      } else if (event.key === "End") {
        const parsed = parseIsoDate(isoDate);
        if (parsed !== null) {
          const dayOfWeek = new Date(Date.UTC(parsed.year, parsed.month, parsed.day)).getUTCDay();
          const offsetFromStart = (dayOfWeek - firstDayOfWeek + 7) % 7;
          nextIso = shiftIsoDate(isoDate, 6 - offsetFromStart);
        }
      } else if (event.key === "PageUp") {
        const parsed = parseIsoDate(isoDate);
        if (parsed !== null) {
          const prev = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
          nextIso = formatIsoDate(prev.getUTCFullYear(), prev.getUTCMonth(), prev.getUTCDate());
        }
      } else if (event.key === "PageDown") {
        const parsed = parseIsoDate(isoDate);
        if (parsed !== null) {
          const next = new Date(Date.UTC(parsed.year, parsed.month + 1, parsed.day));
          nextIso = formatIsoDate(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate());
        }
      }

      if (nextIso === null) {
        return;
      }
      event.preventDefault();
      if (minDate !== undefined && parseIsoDate(minDate) !== null && nextIso < minDate) {
        nextIso = minDate;
      }
      if (maxDate !== undefined && parseIsoDate(maxDate) !== null && nextIso > maxDate) {
        nextIso = maxDate;
      }
      if (nextIso === isoDate) {
        return;
      }
      setFocusedIso(nextIso);
      const parsedNext = parseIsoDate(nextIso);
      const changesMonth =
        parsedNext !== null && (parsedNext.year !== activeYear || parsedNext.month !== activeMonth);
      const existingNode = dayButtonRefs.current.get(nextIso);
      if (existingNode !== undefined && !changesMonth) {
        focusDomElement(existingNode);
      } else {
        // The month grid remounts when the month changes, so focus is restored after commit.
        pendingFocusIsoRef.current = nextIso;
      }
      if (parsedNext !== null && changesMonth) {
        updateYearMonth(parsedNext.year, parsedNext.month);
      }
    },
    [isRtl, firstDayOfWeek, minDate, maxDate, activeYear, activeMonth, updateYearMonth],
  );

  const decadeStart = Math.floor(activeYear / 10) * 10;
  const monthTitle = calendarMonthNames[activeMonth] ?? "";
  let headerLabel = `${monthTitle} ${String(activeYear)}`;
  if (activeView === "year") {
    headerLabel = String(activeYear);
  } else if (activeView === "decade") {
    headerLabel = `${String(decadeStart)}–${String(decadeStart + 9)}`;
  }

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
      width: 280,
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      color: schemeTokens.foreground,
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
    props.style,
  ]);

  const weekRows = useMemo(() => {
    if (activeView !== "month") {
      return [];
    }
    const rows: Array<{ readonly key: string; readonly cells: typeof grid.cells }> = [];
    for (let i = 0; i < grid.cells.length; i += 7) {
      const slice = grid.cells.slice(i, i + 7);
      const firstIso = slice[0]?.isoDate ?? String(i);
      rows.push({ key: `week-${firstIso}`, cells: slice });
    }
    return rows;
  }, [activeView, grid.cells]);

  const hasRangeSelection = props.rangeStart !== undefined && props.rangeStart !== null;

  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const regularWeight = resolveFontWeight(config.typography.weights.regular);
  const mediumWeight = resolveFontWeight(config.typography.weights.medium);
  const semiboldWeight = resolveFontWeight(config.typography.weights.semibold);

  let monthGridAnimation: string | undefined;
  if (!reducedMotion) {
    if (navDirection === "left") {
      monthGridAnimation =
        "vx-slide-left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    } else if (navDirection === "right") {
      monthGridAnimation =
        "vx-slide-right var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    } else {
      monthGridAnimation =
        "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
    }
  }

  const calendarBody = (
    <>
      {props.hideHeader === true ? null : (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["1"] ?? 4,
          }}
        >
          <CalendarHeaderButton
            ariaLabel="Previous period"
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
              handleNavigate(-1);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 32,
              height: 32,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              backgroundColor:
                navHovered === "prev" ? schemeTokens.ramps.neutral.step3 : "transparent",
              boxShadow:
                navFocused === "prev"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              cursor: "pointer",
              color: schemeTokens.foreground,
            }}
            testId={prefix !== undefined ? `${prefix}prev` : undefined}
          >
            <Icon mirrorInRtl name="chevron-left" size={16} />
          </CalendarHeaderButton>

          <CalendarHeaderButton
            ariaLabel={`Switch calendar view from ${activeView}`}
            onBlur={() => {
              setNavFocused((prev) => (prev === "title" ? null : prev));
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                setNavFocused("title");
              }
            }}
            onHoverIn={() => {
              setNavHovered("title");
            }}
            onHoverOut={() => {
              setNavHovered((prev) => (prev === "title" ? null : prev));
            }}
            onPress={handleDrillUp}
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
                navHovered === "title" ? schemeTokens.ramps.neutral.step3 : "transparent",
              boxShadow:
                navFocused === "title"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              cursor: "pointer",
              color: schemeTokens.foreground,
              fontWeight: semiboldWeight,
              fontSize: tokens.typography.sm.fontSize,
              fontVariantNumeric: "tabular-nums",
            }}
            testId={prefix !== undefined ? `${prefix}title` : undefined}
          >
            <TextPrimitive as="span">{headerLabel}</TextPrimitive>
            <Box
              ariaHidden
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: activeView === "decade" ? "rotate(180deg)" : "rotate(0deg)",
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
            >
              <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size={14} />
            </Box>
          </CalendarHeaderButton>

          <CalendarHeaderButton
            ariaLabel="Next period"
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
              handleNavigate(1);
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 32,
              height: 32,
              borderRadius: tokens.radii.sm,
              borderWidth: 0,
              backgroundColor:
                navHovered === "next" ? schemeTokens.ramps.neutral.step3 : "transparent",
              boxShadow:
                navFocused === "next"
                  ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                  : undefined,
              outline: "none",
              cursor: "pointer",
              color: schemeTokens.foreground,
            }}
            testId={prefix !== undefined ? `${prefix}next` : undefined}
          >
            <Icon mirrorInRtl name="chevron-right" size={16} />
          </CalendarHeaderButton>
        </Box>
      )}

      {activeView === "month" ? (
        <Box
          ariaLabel={headerLabel}
          role="grid"
          style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1"] ?? 4 }}
        >
          <Box
            role="row"
            style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}
            testId={prefix !== undefined ? `${prefix}weekdays` : undefined}
          >
            {orderedWeekdays.map((weekday) => (
              <Box
                key={weekday}
                role="columnheader"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 24,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                    fontWeight: mediumWeight,
                  }}
                >
                  {weekday}
                </TextPrimitive>
              </Box>
            ))}
          </Box>

          <Box
            key={`${String(activeYear)}-${String(activeMonth)}`}
            onLostPointerCapture={
              props.disableSwipe !== true ? monthSwipe.handlers.onLostPointerCapture : undefined
            }
            onPointerCancel={
              props.disableSwipe !== true ? monthSwipe.handlers.onPointerCancel : undefined
            }
            onPointerDown={
              props.disableSwipe !== true ? monthSwipe.handlers.onPointerDown : undefined
            }
            onPointerLeave={() => {
              if (onHoverDate !== undefined) {
                onHoverDate(null);
              }
            }}
            onPointerMove={
              props.disableSwipe !== true ? monthSwipe.handlers.onPointerMove : undefined
            }
            onPointerUp={props.disableSwipe !== true ? monthSwipe.handlers.onPointerUp : undefined}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 2,
              touchAction: props.disableSwipe !== true ? "pan-y" : undefined,
              transform:
                monthSwipe.offsetPx !== 0
                  ? `translate3d(${String(Math.round(monthSwipe.offsetPx * 0.35))}px, 0, 0)`
                  : undefined,
              animation: monthGridAnimation,
            }}
            testId={prefix !== undefined ? `${prefix}grid` : undefined}
          >
            {weekRows.map((weekRow) => (
              <Box
                key={weekRow.key}
                role="row"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: hasRangeSelection ? 0 : 2,
                }}
              >
                {weekRow.cells.map((cell) => {
                  const isSelected = selectedDate === cell.isoDate;
                  const isToday = cell.isoDate === todayIso;
                  const isDisabled = checkDisabled(cell.isoDate);
                  const isHovered = hoveredIso === cell.isoDate && !isDisabled;
                  const isTabTarget = tabTargetIso === cell.isoDate;
                  const isDomFocused = activeFocusIso === cell.isoDate;
                  const isRangeEndpoint = cell.isRangeStart || cell.isRangeEnd;
                  const isRangeMiddle = cell.isInRange && !isRangeEndpoint;
                  const cellEvents = eventsByDate.get(cell.isoDate);

                  let bgColor = "transparent";
                  let textColor = cell.isCurrentMonth
                    ? schemeTokens.foreground
                    : schemeTokens.foregroundMuted;

                  if (isSelected || isRangeEndpoint) {
                    bgColor = schemeTokens.ramps[tone].step9;
                    textColor = schemeTokens.ramps[tone].onSolid;
                  } else if (cell.isInRange) {
                    bgColor = schemeTokens.ramps[tone].step3;
                    textColor = schemeTokens.ramps[tone].step11;
                  } else if (isHovered) {
                    bgColor = schemeTokens.ramps.neutral.step3;
                  }

                  let cellOpacity = cell.isCurrentMonth ? 1 : 0.6;
                  if (isDisabled) {
                    cellOpacity = 0.35;
                  }

                  let cellRadiusStyle: PrimitiveStyle = { borderRadius: tokens.radii.sm };
                  if (isRangeMiddle) {
                    cellRadiusStyle = { borderRadius: 0 };
                  } else if (cell.isRangeStart && !cell.isRangeEnd && cell.isInRange) {
                    cellRadiusStyle = {
                      borderStartStartRadius: tokens.radii.sm,
                      borderEndStartRadius: tokens.radii.sm,
                      borderStartEndRadius: 0,
                      borderEndEndRadius: 0,
                    };
                  } else if (cell.isRangeEnd && !cell.isRangeStart && cell.isInRange) {
                    cellRadiusStyle = {
                      borderStartStartRadius: 0,
                      borderEndStartRadius: 0,
                      borderStartEndRadius: tokens.radii.sm,
                      borderEndEndRadius: tokens.radii.sm,
                    };
                  }

                  const showTodayRing = isToday && !isSelected && !isRangeEndpoint;
                  const hasCellEvents = cellEvents !== undefined && cellEvents.length > 0;
                  const showTodayDot = isToday && !hasCellEvents;

                  return (
                    <PressablePrimitive
                      ariaCurrent={isToday ? "date" : undefined}
                      ariaDisabled={isDisabled ? true : undefined}
                      ariaLabel={isToday ? `${cell.isoDate} (Today)` : cell.isoDate}
                      ariaSelected={isSelected || isRangeEndpoint}
                      key={cell.isoDate}
                      onBlur={() => {
                        setActiveFocusIso((prev) => (prev === cell.isoDate ? null : prev));
                      }}
                      onFocus={() => {
                        setFocusedIso(cell.isoDate);
                        if (shouldShowFocusRing()) {
                          setActiveFocusIso(cell.isoDate);
                        }
                      }}
                      onHoverIn={() => {
                        if (!isDisabled) {
                          setHoveredIso(cell.isoDate);
                          if (onHoverDate !== undefined) {
                            onHoverDate(cell.isoDate);
                          }
                          onDayPointerEnter?.(cell.isoDate);
                        }
                      }}
                      onPressIn={() => {
                        if (!isDisabled) {
                          onDayPointerDown?.(cell.isoDate);
                        }
                      }}
                      onPressOut={() => {
                        if (!isDisabled) {
                          onDayPointerUp?.(cell.isoDate);
                        }
                      }}
                      onHoverOut={() => {
                        setHoveredIso((prev) => (prev === cell.isoDate ? null : prev));
                      }}
                      onKeyDown={(event) => {
                        handleDayKeyDown(cell.isoDate, event);
                      }}
                      onPress={() => {
                        selectDate(cell.isoDate);
                      }}
                      ref={(node) => {
                        if (node === null) {
                          dayButtonRefs.current.delete(cell.isoDate);
                        } else {
                          dayButtonRefs.current.set(cell.isoDate, node);
                        }
                      }}
                      role="gridcell"
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        height: 34,
                        ...cellRadiusStyle,
                        borderWidth: showTodayRing ? 1 : 0,
                        borderStyle: showTodayRing ? "solid" : undefined,
                        borderColor: showTodayRing ? schemeTokens.ramps[tone].step9 : undefined,
                        backgroundColor: bgColor,
                        color: textColor,
                        boxShadow: isDomFocused
                          ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                          : undefined,
                        outline: "none",
                        cursor: isDisabled ? "not-allowed" : "pointer",
                        opacity: cellOpacity,
                        padding: 0,
                        fontSize: tokens.typography.sm.fontSize,
                        fontVariantNumeric: "tabular-nums",
                        fontWeight:
                          isSelected || isRangeEndpoint || isToday ? semiboldWeight : regularWeight,
                        position: "relative",
                        zIndex: isDomFocused ? 1 : undefined,
                        transition: reducedMotion
                          ? undefined
                          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-radius var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        animation:
                          (isSelected || isRangeEndpoint) && !reducedMotion
                            ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                            : undefined,
                      }}
                      tabIndex={isTabTarget ? 0 : -1}
                      testId={prefix !== undefined ? `${prefix}day-${cell.isoDate}` : undefined}
                      type="button"
                    >
                      <TextPrimitive as="span">{String(cell.day)}</TextPrimitive>
                      {hasCellEvents ? (
                        <Box
                          ariaHidden
                          as="span"
                          style={{
                            position: "absolute",
                            bottom: 3,
                            left: "50%",
                            transform: "translateX(-50%)",
                            display: "flex",
                            flexDirection: "row",
                            gap: 2,
                            pointerEvents: "none",
                          }}
                          testId={
                            prefix !== undefined ? `${prefix}events-${cell.isoDate}` : undefined
                          }
                        >
                          {cellEvents.slice(0, 3).map((entry) => {
                            const markerTone = entry.marker.tone ?? tone;
                            const dotColor =
                              isSelected || isRangeEndpoint
                                ? schemeTokens.ramps[tone].onSolid
                                : schemeTokens.ramps[markerTone].step9;
                            return (
                              <Box
                                as="span"
                                key={entry.key}
                                style={{
                                  width: 4,
                                  height: 4,
                                  borderRadius: tokens.radii.full,
                                  backgroundColor: dotColor,
                                }}
                              />
                            );
                          })}
                        </Box>
                      ) : null}
                      {showTodayDot ? (
                        <Box
                          ariaHidden
                          as="span"
                          style={{
                            position: "absolute",
                            bottom: 3,
                            left: "50%",
                            transform: "translateX(-50%)",
                            width: 4,
                            height: 4,
                            borderRadius: tokens.radii.full,
                            backgroundColor:
                              isSelected || isRangeEndpoint
                                ? schemeTokens.ramps[tone].onSolid
                                : schemeTokens.ramps[tone].step9,
                            pointerEvents: "none",
                          }}
                          testId={prefix !== undefined ? `${prefix}today-dot` : undefined}
                        />
                      ) : null}
                    </PressablePrimitive>
                  );
                })}
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}

      {activeView === "year" ? (
        <Box
          ariaLabel={`Months of ${String(activeYear)}`}
          role="grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: tokens.spacing["1.5"] ?? 6,
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testId={prefix !== undefined ? `${prefix}year-grid` : undefined}
        >
          {grid.cells.map((cell) => {
            const label = (calendarMonthNames[cell.month] ?? "").slice(0, 3);
            const isCurrent = cell.month === activeMonth;
            const periodKey = `month-${String(cell.month)}`;
            const isHovered = hoveredPeriodKey === periodKey;
            let monthBg = "transparent";
            if (isCurrent) {
              monthBg = schemeTokens.ramps[tone].step9;
            } else if (isHovered) {
              monthBg = schemeTokens.ramps.neutral.step3;
            }
            return (
              <PressablePrimitive
                ariaSelected={isCurrent}
                key={cell.isoDate}
                onHoverIn={() => {
                  setHoveredPeriodKey(periodKey);
                }}
                onHoverOut={() => {
                  setHoveredPeriodKey((prev) => (prev === periodKey ? null : prev));
                }}
                onPress={() => {
                  updateYearMonth(activeYear, cell.month);
                  updateView("month");
                }}
                role="gridcell"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 40,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: monthBg,
                  color: isCurrent ? schemeTokens.ramps[tone].onSolid : schemeTokens.foreground,
                  fontSize: tokens.typography.sm.fontSize,
                  fontWeight: isCurrent ? semiboldWeight : regularWeight,
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={prefix !== undefined ? `${prefix}month-${String(cell.month)}` : undefined}
                type="button"
              >
                <TextPrimitive as="span">{label}</TextPrimitive>
              </PressablePrimitive>
            );
          })}
        </Box>
      ) : null}

      {activeView === "decade" ? (
        <Box
          ariaLabel={`Years ${String(decadeStart)} to ${String(decadeStart + 9)}`}
          role="grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: tokens.spacing["1.5"] ?? 6,
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testId={prefix !== undefined ? `${prefix}decade-grid` : undefined}
        >
          {grid.cells.map((cell) => {
            const isCurrent = cell.year === activeYear;
            const periodKey = `year-${String(cell.year)}`;
            const isHovered = hoveredPeriodKey === periodKey;
            let yearBg = "transparent";
            if (isCurrent) {
              yearBg = schemeTokens.ramps[tone].step9;
            } else if (isHovered) {
              yearBg = schemeTokens.ramps.neutral.step3;
            }
            return (
              <PressablePrimitive
                ariaSelected={isCurrent}
                key={cell.isoDate}
                onHoverIn={() => {
                  setHoveredPeriodKey(periodKey);
                }}
                onHoverOut={() => {
                  setHoveredPeriodKey((prev) => (prev === periodKey ? null : prev));
                }}
                onPress={() => {
                  updateYearMonth(cell.year, activeMonth);
                  updateView("year");
                }}
                role="gridcell"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 40,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  backgroundColor: yearBg,
                  color: isCurrent ? schemeTokens.ramps[tone].onSolid : schemeTokens.foreground,
                  opacity: cell.isCurrentMonth ? 1 : 0.55,
                  fontSize: tokens.typography.sm.fontSize,
                  fontVariantNumeric: "tabular-nums",
                  fontWeight: isCurrent ? semiboldWeight : regularWeight,
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={prefix !== undefined ? `${prefix}year-${String(cell.year)}` : undefined}
                type="button"
              >
                <TextPrimitive as="span">{String(cell.year)}</TextPrimitive>
              </PressablePrimitive>
            );
          })}
        </Box>
      ) : null}
      {props.showTodayButton === true ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-start",
            paddingTop: tokens.spacing["1.5"] ?? 6,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: "solid",
            borderTopColor: schemeTokens.borderSubtle,
          }}
        >
          <PressablePrimitive
            ariaLabel="Jump to today"
            onBlur={() => {
              setNavFocused((prev) => (prev === "today" ? null : prev));
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                setNavFocused("today");
              }
            }}
            onHoverIn={() => {
              setNavHovered("today");
            }}
            onHoverOut={() => {
              setNavHovered((prev) => (prev === "today" ? null : prev));
            }}
            onPress={handleJumpToday}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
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
              cursor: "pointer",
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: mediumWeight,
            }}
            testId={prefix !== undefined ? `${prefix}today` : undefined}
            type="button"
          >
            <TextPrimitive as="span">Today</TextPrimitive>
          </PressablePrimitive>
        </Box>
      ) : null}
    </>
  );

  if (props.embedded === true) {
    return (
      <Box
        ariaLabel={headerLabel}
        id={props.id}
        role="application"
        style={rootStyle}
        testId={props.testId}
      >
        {calendarBody}
      </Box>
    );
  }

  return (
    <SurfaceFrame
      ariaLabel={headerLabel}
      emphasis="outline"
      id={props.id}
      padding={tokens.spacing["3"] ?? 12}
      radius={tokens.radii.lg}
      role="application"
      style={rootStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      {calendarBody}
    </SurfaceFrame>
  );
}
