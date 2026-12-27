import { useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useSwipeGesture } from "../../../hooks/use-swipe-gesture/index.js";
import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  MinimumWidth,
  TextSlot,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { calendarMonthNames } from "../constants/calendar_month_names.js";
import { CALENDAR_PERIOD_COLUMNS } from "../constants/calendar_period_columns.js";
import { CalendarController } from "../controllers/calendar_controller.js";
import { CalendarStyleResolver } from "../styles/calendar_style_resolver.js";
import { buildPeriodRows } from "../utils/build_period_rows.js";
import { CalendarLocaleFormatter } from "../utils/calendar_locale_formatter.js";
import { CalendarHeaderButton } from "./CalendarHeaderButton.js";

import type { ReactElement } from "react";

import type { TemporalState } from "@voloux/ui/core";

import type { CalendarProps } from "../types/calendar_props.js";

export function Calendar(props: CalendarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { locale: contextLocale, messages } = useVolouxMessages();
  const resolvedLocale = props.locale ?? contextLocale;
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const tone = props.tone ?? "brand";
  const firstDayOfWeek = props.firstDayOfWeek ?? config.defaults.date.firstDayOfWeek;
  const resolvedCalendar = props.calendar ?? config.defaults.date.calendar;
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const navHitSlop = Math.max(0, Math.ceil((config.geometry.touchTargetMin - 32) / 2));
  const dayButtonRefs = useRef<Map<string, unknown>>(new Map());
  const isRtl = direction === "rtl";
  const isDisabled = props.disabled === true;
  const buttonCursor = isDisabled ? "not-allowed" : "pointer";

  const modelOptions = {
    value: props.value,
    defaultValue: props.defaultValue,
    year: props.year,
    month: props.month,
    view: props.view,
    defaultView: props.defaultView,
    firstDayOfWeek,
    todayDate: props.todayDate,
    timeZone: props.timeZone ?? config.defaults.date.timeZone,
    minDate: props.minDate,
    maxDate: props.maxDate,
    disabledDates: props.disabledDates,
    isDateDisabled: props.isDateDisabled,
    rangeStart: props.rangeStart,
    rangeEnd: props.rangeEnd,
    hoverDate: props.hoverDate,
  };

  const [_temporalSnapshot, controller] = useMvcController<TemporalState, CalendarController>(
    () => new CalendarController(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );
  const state = controller.getState();

  useEffect(() => {
    controller.flushPendingFocus(dayButtonRefs.current);
  }, [controller, state.viewYear, state.viewMonth, state.activeView, state.focusedIso]);

  const { autoFocus } = props;
  useEffect(() => {
    if (autoFocus === true) {
      controller.focusCurrentDay(dayButtonRefs.current);
    }
  }, [autoFocus, controller]);

  const eventsByDate = useMemo(
    () => CalendarController.groupEventsByDate(props.events),
    [props.events],
  );

  const orderedWeekdays = useMemo(
    () => CalendarLocaleFormatter.formatWeekdays(firstDayOfWeek, resolvedLocale),
    [firstDayOfWeek, resolvedLocale],
  );

  const formattedHeaderLabel = useMemo(
    () =>
      CalendarLocaleFormatter.formatHeaderLabel({
        year: state.viewYear,
        month: state.viewMonth,
        view: state.activeView,
        locale: resolvedLocale,
        calendar: resolvedCalendar,
        fallback: state.headerLabel,
      }),
    [
      state.viewYear,
      state.viewMonth,
      state.activeView,
      state.headerLabel,
      resolvedLocale,
      resolvedCalendar,
    ],
  );

  const periodRows = useMemo(() => buildPeriodRows(state.grid.cells), [state.grid]);

  const {
    onMonthChange,
    onViewChange,
    onSelectDate,
    onHoverDate,
    onDayPointerDown,
    onDayPointerEnter,
    onDayPointerUp,
  } = props;

  const monthSwipe = useSwipeGesture({
    axis: "horizontal",
    enabled: state.activeView === "month" && props.disableSwipe !== true && !isDisabled,
    onSwipeCommit: (dir) => {
      const step: -1 | 1 = (dir === -1) === isRtl ? -1 : 1;
      controller.navigatePeriod(step, { onMonthChange, onHaptic: haptics.trigger });
    },
  });

  const rootStyle = useMemo(
    () =>
      CalendarStyleResolver.resolveRootStyle({
        config,
        tokens,
        schemeTokens,
        isEmbedded: props.embedded === true,
        isDisabled,
        style: props.style,
      }),
    [config, tokens, schemeTokens, props.embedded, isDisabled, props.style],
  );

  const hasRangeSelection = props.rangeStart !== undefined && props.rangeStart !== null;
  const prefix = props.testId !== undefined ? `${props.testId}-` : undefined;
  const weights = CalendarStyleResolver.resolveFontWeights(config);
  const focusRingShadow = CalendarStyleResolver.resolveFocusRingShadow(config, schemeTokens);
  const monthGridAnimation = CalendarStyleResolver.resolveMonthGridAnimation(
    reducedMotion,
    state.navDirection,
  );

  const calendarBody = (
    <>
      <MinimumWidth
        gap={tokens.spacing["2"] ?? 8}
        width={CalendarStyleResolver.resolveContentWidth(tokens, props.embedded === true)}
      />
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
            ariaLabel={messages.previousMonth}
            disabled={isDisabled}
            hitSlop={navHitSlop}
            onBlur={() => {
              controller.clearNavFocused("prev");
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                controller.setNavFocused("prev");
              }
            }}
            onHoverIn={() => {
              controller.setNavHovered("prev");
            }}
            onHoverOut={() => {
              controller.clearNavHovered("prev");
            }}
            onPress={() => {
              controller.navigatePeriod(-1, { onMonthChange, onHaptic: haptics.trigger });
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: TextScaleResolver.resolveRoom(tokens, 32),
              height: TextScaleResolver.resolveRoom(tokens, 32),
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              borderWidth: 0,
              backgroundColor:
                state.navHovered === "prev"
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              boxShadow: state.navFocused === "prev" ? focusRingShadow : undefined,
              outline: "none",
              cursor: buttonCursor,
              color: schemeTokens.foreground,
            }}
            testId={prefix !== undefined ? `${prefix}prev` : undefined}
          >
            <Icon mirrorInRtl name="chevron-left" size="md" />
          </CalendarHeaderButton>

          <CalendarHeaderButton
            ariaLabel={`Switch calendar view from ${state.activeView}`}
            canShrink
            disabled={isDisabled}
            onBlur={() => {
              controller.clearNavFocused("title");
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                controller.setNavFocused("title");
              }
            }}
            onHoverIn={() => {
              controller.setNavHovered("title");
            }}
            onHoverOut={() => {
              controller.clearNavHovered("title");
            }}
            onPress={() => {
              controller.drillUp(onViewChange);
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
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              borderWidth: 0,
              backgroundColor:
                state.navHovered === "title"
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              boxShadow: state.navFocused === "title" ? focusRingShadow : undefined,
              outline: "none",
              cursor: buttonCursor,
              color: schemeTokens.foreground,
              fontWeight: weights.semibold,
              fontSize: tokens.typography.sm.fontSize,
              fontVariantNumeric: "tabular-nums",
              textAlign: "center",
            }}
            testId={prefix !== undefined ? `${prefix}title` : undefined}
          >
            <TextSlot content={formattedHeaderLabel} />
            <Box
              ariaHidden
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: state.activeView === "decade" ? "rotate(180deg)" : "rotate(0deg)",
                transition: reducedMotion
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
            >
              <Icon color={schemeTokens.foregroundMuted} name="chevron-down" size="sm" />
            </Box>
          </CalendarHeaderButton>

          <CalendarHeaderButton
            ariaLabel={messages.nextMonth}
            disabled={isDisabled}
            hitSlop={navHitSlop}
            onBlur={() => {
              controller.clearNavFocused("next");
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                controller.setNavFocused("next");
              }
            }}
            onHoverIn={() => {
              controller.setNavHovered("next");
            }}
            onHoverOut={() => {
              controller.clearNavHovered("next");
            }}
            onPress={() => {
              controller.navigatePeriod(1, { onMonthChange, onHaptic: haptics.trigger });
            }}
            pressOpacity={config.interaction.press.opacity}
            pressScale={config.interaction.press.scale}
            reducedMotion={reducedMotion}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: TextScaleResolver.resolveRoom(tokens, 32),
              height: TextScaleResolver.resolveRoom(tokens, 32),
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              borderWidth: 0,
              backgroundColor:
                state.navHovered === "next"
                  ? TonalFillResolver.resolve(schemeTokens)
                  : "transparent",
              boxShadow: state.navFocused === "next" ? focusRingShadow : undefined,
              outline: "none",
              cursor: buttonCursor,
              color: schemeTokens.foreground,
            }}
            testId={prefix !== undefined ? `${prefix}next` : undefined}
          >
            <Icon mirrorInRtl name="chevron-right" size="md" />
          </CalendarHeaderButton>
        </Box>
      )}

      {state.activeView === "month" ? (
        <Box
          ariaLabel={formattedHeaderLabel}
          role="grid"
          style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["1"] ?? 4 }}
        >
          <Box
            role="row"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gap: tokens.spacing["0.5"] ?? 2,
            }}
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
                  height: TextScaleResolver.resolveRoom(tokens, 24),
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                    fontWeight: weights.medium,
                  }}
                >
                  {weekday}
                </TextPrimitive>
              </Box>
            ))}
          </Box>

          <Box
            key={`${String(state.viewYear)}-${String(state.viewMonth)}`}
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
              onHoverDate?.(null);
            }}
            onPointerMove={
              props.disableSwipe !== true ? monthSwipe.handlers.onPointerMove : undefined
            }
            onPointerUp={props.disableSwipe !== true ? monthSwipe.handlers.onPointerUp : undefined}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["0.5"] ?? 2,
              touchAction: monthSwipe.touchAction,
              transform:
                monthSwipe.offsetPx !== 0
                  ? `translate3d(${String(Math.round(monthSwipe.offsetPx * 0.35))}px, 0, 0)`
                  : undefined,
              animation: monthGridAnimation,
            }}
            swipeDirections={monthSwipe.swipeDirections}
            testId={prefix !== undefined ? `${prefix}grid` : undefined}
          >
            {state.weekRows.map((weekRow) => (
              <Box
                key={weekRow.key}
                role="row"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: hasRangeSelection ? 0 : (tokens.spacing["0.5"] ?? 2),
                }}
              >
                {weekRow.cells.map((cell) => {
                  const isSelected = state.selectedIso === cell.isoDate;
                  const isToday = cell.isoDate === state.todayIso;
                  const isUnavailable = controller.isDateDisabled(cell.isoDate);
                  const isInactive = isDisabled || isUnavailable;
                  const isHovered = state.hoveredIso === cell.isoDate && !isInactive;
                  const isTabTarget = state.tabTargetIso === cell.isoDate;
                  const isDomFocused = state.activeFocusIso === cell.isoDate;
                  const isRangeEndpoint = cell.isRangeStart || cell.isRangeEnd;
                  const isPreviewRange =
                    hasRangeSelection &&
                    (props.rangeEnd === undefined || props.rangeEnd === null) &&
                    props.hoverDate !== undefined &&
                    props.hoverDate !== null &&
                    cell.isInRange;
                  const dayLabel = CalendarLocaleFormatter.formatDayNumber(
                    cell.isoDate,
                    cell.day,
                    resolvedLocale,
                    resolvedCalendar,
                  );
                  const cellEvents = eventsByDate.get(cell.isoDate);
                  const hasCellEvents = cellEvents !== undefined && cellEvents.length > 0;
                  const showTodayDot = isToday && !hasCellEvents;

                  const cellVisuals = CalendarStyleResolver.resolveDayCellVisuals({
                    cell,
                    isSelected,
                    isToday,
                    // A disabled calendar is faded as a whole.
                    isDisabled: isUnavailable && !isDisabled,
                    isHovered,
                    tone,
                    tokens,
                    schemeTokens,
                  });

                  return (
                    <PressablePrimitive
                      ariaCurrent={isToday ? "date" : undefined}
                      ariaDisabled={isUnavailable ? true : undefined}
                      ariaLabel={isToday ? `${cell.isoDate} (${messages.today})` : cell.isoDate}
                      ariaSelected={isSelected || isRangeEndpoint}
                      dataAttributes={
                        isPreviewRange ? { "data-in-preview-range": "true" } : undefined
                      }
                      disabled={isDisabled}
                      key={cell.isoDate}
                      onBlur={() => {
                        controller.clearActiveFocusIso(cell.isoDate);
                      }}
                      onFocus={() => {
                        controller.focusDate(cell.isoDate);
                        if (shouldShowFocusRing()) {
                          controller.setActiveFocusIso(cell.isoDate);
                        }
                        if (
                          !isInactive &&
                          hasRangeSelection &&
                          (props.rangeEnd === undefined || props.rangeEnd === null)
                        ) {
                          onHoverDate?.(cell.isoDate);
                        }
                      }}
                      onHoverIn={() => {
                        if (!isInactive) {
                          controller.setHoveredIso(cell.isoDate);
                          onHoverDate?.(cell.isoDate);
                          onDayPointerEnter?.(cell.isoDate);
                        }
                      }}
                      onHoverOut={() => {
                        controller.clearHoveredIso(cell.isoDate);
                      }}
                      onKeyDown={(event) => {
                        controller.handleDayKeyDown(cell.isoDate, event, {
                          isRtl,
                          dayNodes: dayButtonRefs.current,
                          onMonthChange,
                        });
                      }}
                      onPress={() => {
                        controller.selectCalendarDate(cell.isoDate, {
                          onSelectDate,
                          onHaptic: haptics.trigger,
                        });
                      }}
                      onPressIn={() => {
                        if (!isInactive) {
                          onDayPointerDown?.(cell.isoDate);
                        }
                      }}
                      onPressOut={() => {
                        if (!isInactive) {
                          onDayPointerUp?.(cell.isoDate);
                        }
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
                        height: TextScaleResolver.resolveRoom(tokens, 34),
                        ...cellVisuals.cellRadiusStyle,
                        borderWidth: cellVisuals.showTodayRing ? 1 : 0,
                        borderStyle: cellVisuals.showTodayRing ? "solid" : undefined,
                        borderColor: cellVisuals.showTodayRing
                          ? schemeTokens.ramps[tone].step9
                          : undefined,
                        backgroundColor: cellVisuals.bgColor,
                        color: cellVisuals.textColor,
                        boxShadow: isDomFocused ? focusRingShadow : undefined,
                        outline: "none",
                        cursor: isInactive ? "not-allowed" : "pointer",
                        opacity: cellVisuals.cellOpacity,
                        padding: 0,
                        fontSize: tokens.typography.sm.fontSize,
                        fontVariantNumeric: "tabular-nums",
                        fontWeight:
                          isSelected || isRangeEndpoint || isToday
                            ? weights.semibold
                            : weights.regular,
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
                      <TextPrimitive as="span">{dayLabel}</TextPrimitive>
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
                            gap: tokens.spacing["0.5"] ?? 2,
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

      {state.activeView === "year" ? (
        <Box
          ariaLabel={`Months of ${String(state.viewYear)}`}
          role="grid"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["1.5"] ?? 6,
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testId={prefix !== undefined ? `${prefix}year-grid` : undefined}
        >
          {periodRows.map((row) => (
            <Box
              key={row.key}
              role="row"
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${String(CALENDAR_PERIOD_COLUMNS)}, 1fr)`,
                gap: tokens.spacing["1.5"] ?? 6,
              }}
            >
              {row.cells.map((cell) => {
                const label =
                  resolvedLocale.toLowerCase().startsWith("en") && resolvedCalendar === "gregory"
                    ? (calendarMonthNames[cell.month] ?? "").slice(0, 3)
                    : CalendarLocaleFormatter.formatMonthShort(
                        state.viewYear,
                        cell.month,
                        resolvedLocale,
                        resolvedCalendar,
                      );
                const isCurrent = cell.month === state.viewMonth;
                const periodKey = `month-${String(cell.month)}`;
                const isHovered = state.hoveredPeriodKey === periodKey;
                let monthBg = "transparent";
                if (isCurrent) {
                  monthBg = schemeTokens.ramps[tone].step9;
                } else if (isHovered) {
                  monthBg = TonalFillResolver.resolve(schemeTokens);
                }
                return (
                  <PressablePrimitive
                    ariaSelected={isCurrent}
                    disabled={isDisabled}
                    key={cell.isoDate}
                    onHoverIn={() => {
                      controller.setHoveredPeriodKey(periodKey);
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredPeriodKey(periodKey);
                    }}
                    onFocus={() => {
                      controller.focusPeriod(cell.isoDate);
                    }}
                    onPress={() => {
                      controller.openPeriod(cell.isoDate, {
                        dayNodes: dayButtonRefs.current,
                        onMonthChange,
                        onViewChange,
                      });
                    }}
                    onKeyDown={(event) => {
                      controller.handlePeriodKeyDown(cell.isoDate, event, {
                        isRtl,
                        dayNodes: dayButtonRefs.current,
                        onMonthChange,
                      });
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
                      alignItems: "center",
                      justifyContent: "center",
                      height: TextScaleResolver.resolveRoom(tokens, 40),
                      borderRadius: tokens.radii.sm,
                      borderWidth: 0,
                      backgroundColor: monthBg,
                      color: isCurrent ? schemeTokens.ramps[tone].onSolid : schemeTokens.foreground,
                      fontSize: tokens.typography.sm.fontSize,
                      fontWeight: isCurrent ? weights.semibold : weights.regular,
                      cursor: buttonCursor,
                      transition: reducedMotion
                        ? undefined
                        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                    tabIndex={state.tabTargetIso === cell.isoDate ? 0 : -1}
                    testId={
                      prefix !== undefined ? `${prefix}month-${String(cell.month)}` : undefined
                    }
                    type="button"
                  >
                    <TextPrimitive as="span">{label}</TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>
          ))}
        </Box>
      ) : null}

      {state.activeView === "decade" ? (
        <Box
          ariaLabel={`Years ${String(state.decadeStart)} to ${String(state.decadeStart + 9)}`}
          role="grid"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["1.5"] ?? 6,
            animation: reducedMotion
              ? undefined
              : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          testId={prefix !== undefined ? `${prefix}decade-grid` : undefined}
        >
          {periodRows.map((row) => (
            <Box
              key={row.key}
              role="row"
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${String(CALENDAR_PERIOD_COLUMNS)}, 1fr)`,
                gap: tokens.spacing["1.5"] ?? 6,
              }}
            >
              {row.cells.map((cell) => {
                const isCurrent = cell.year === state.viewYear;
                const periodKey = `year-${String(cell.year)}`;
                const isHovered = state.hoveredPeriodKey === periodKey;
                let yearBg = "transparent";
                let yearColor = cell.isCurrentMonth
                  ? schemeTokens.foreground
                  : schemeTokens.foregroundMuted;
                if (isCurrent) {
                  yearBg = schemeTokens.ramps[tone].step9;
                  yearColor = schemeTokens.ramps[tone].onSolid;
                } else if (isHovered) {
                  yearBg = TonalFillResolver.resolve(schemeTokens);
                }
                return (
                  <PressablePrimitive
                    ariaSelected={isCurrent}
                    disabled={isDisabled}
                    key={cell.isoDate}
                    onHoverIn={() => {
                      controller.setHoveredPeriodKey(periodKey);
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredPeriodKey(periodKey);
                    }}
                    onFocus={() => {
                      controller.focusPeriod(cell.isoDate);
                    }}
                    onPress={() => {
                      controller.openPeriod(cell.isoDate, {
                        dayNodes: dayButtonRefs.current,
                        onMonthChange,
                        onViewChange,
                      });
                    }}
                    onKeyDown={(event) => {
                      controller.handlePeriodKeyDown(cell.isoDate, event, {
                        isRtl,
                        dayNodes: dayButtonRefs.current,
                        onMonthChange,
                      });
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
                      alignItems: "center",
                      justifyContent: "center",
                      height: TextScaleResolver.resolveRoom(tokens, 40),
                      borderRadius: tokens.radii.sm,
                      borderWidth: 0,
                      backgroundColor: yearBg,
                      color: yearColor,
                      fontSize: tokens.typography.sm.fontSize,
                      fontVariantNumeric: "tabular-nums",
                      fontWeight: isCurrent ? weights.semibold : weights.regular,
                      cursor: buttonCursor,
                      transition: reducedMotion
                        ? undefined
                        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                    }}
                    tabIndex={state.tabTargetIso === cell.isoDate ? 0 : -1}
                    testId={prefix !== undefined ? `${prefix}year-${String(cell.year)}` : undefined}
                    type="button"
                  >
                    <TextPrimitive as="span">{String(cell.year)}</TextPrimitive>
                  </PressablePrimitive>
                );
              })}
            </Box>
          ))}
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
            borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
            borderStyle: "solid",
            borderTopColor: schemeTokens.borderSubtle,
          }}
        >
          <PressablePrimitive
            ariaLabel={messages.jumpToToday}
            disabled={isDisabled}
            expandHitTarget
            onBlur={() => {
              controller.clearNavFocused("today");
            }}
            onFocus={() => {
              if (shouldShowFocusRing()) {
                controller.setNavFocused("today");
              }
            }}
            onHoverIn={() => {
              controller.setNavHovered("today");
            }}
            onHoverOut={() => {
              controller.clearNavHovered("today");
            }}
            onPress={() => {
              controller.jumpToday({
                dayNodes: dayButtonRefs.current,
                onMonthChange,
                onViewChange,
                onSelectDate,
                onHaptic: haptics.trigger,
              });
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: tokens.spacing["1"] ?? 4,
              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
              borderWidth: 0,
              backgroundColor:
                state.navHovered === "today"
                  ? TonalFillResolver.resolve(schemeTokens, "medium", tone)
                  : TonalFillResolver.resolve(schemeTokens, "subtle", tone),
              color: schemeTokens.ramps[tone].step11,
              boxShadow: state.navFocused === "today" ? focusRingShadow : undefined,
              outline: "none",
              cursor: buttonCursor,
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: weights.medium,
            }}
            testId={prefix !== undefined ? `${prefix}today` : undefined}
            type="button"
          >
            <TextPrimitive as="span" style={UiLabelStyleResolver.resolveButton(config)}>
              {messages.today}
            </TextPrimitive>
          </PressablePrimitive>
        </Box>
      ) : null}
    </>
  );

  if (props.embedded === true) {
    return (
      <Box
        ariaLabel={formattedHeaderLabel}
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
      ariaLabel={formattedHeaderLabel}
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
