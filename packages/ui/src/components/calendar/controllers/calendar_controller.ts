import { TemporalController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { CALENDAR_PERIOD_COLUMNS } from "../constants/calendar_period_columns.js";
import { CalendarModel } from "../models/calendar_model.js";
import { clampIsoDate } from "../utils/clamp_iso_date.js";
import { formatIsoDate } from "../utils/format_iso_date.js";
import { parseIsoDate } from "../utils/parse_iso_date.js";
import { shiftIsoDate } from "../utils/shift_iso_date.js";
import { shiftIsoMonth } from "../utils/shift_iso_month.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { CalendarEventEntry } from "../types/calendar_event_entry.js";
import type { CalendarEventMarker } from "../types/calendar_event_marker.js";
import type { CalendarKeyEvent } from "../types/calendar_key_event.js";
import type { CalendarModelOptions } from "../types/calendar_model_options.js";
import type { CalendarNavControl } from "../types/calendar_nav_control.js";
import type { CalendarState } from "../types/calendar_state.js";
import type { CalendarView } from "../types/calendar_view.js";

export class CalendarController extends TemporalController<CalendarModel> {
  #pendingFocusIso: string | null = null;

  constructor(modelOrOptions: CalendarModel | CalendarModelOptions) {
    super(
      modelOrOptions instanceof CalendarModel ? modelOrOptions : new CalendarModel(modelOrOptions),
    );
  }

  static groupEventsByDate(
    events: readonly CalendarEventMarker[] | undefined,
  ): ReadonlyMap<string, readonly CalendarEventEntry[]> {
    const map = new Map<string, CalendarEventEntry[]>();
    if (events === undefined) {
      return map;
    }
    let counter = 0;
    for (const marker of events) {
      counter += 1;
      const entry: CalendarEventEntry = { key: `${marker.date}-${String(counter)}`, marker };
      const existing = map.get(marker.date);
      if (existing !== undefined) {
        existing.push(entry);
      } else {
        map.set(marker.date, [entry]);
      }
    }
    return map;
  }

  /** How many months or years a key moves on in their view. */
  static #resolvePeriodStep(
    key: string,
    options: { readonly column: number; readonly isRtl: boolean; readonly pageSize: number },
  ): number | null {
    const steps: Readonly<Record<string, number>> = {
      ArrowDown: CALENDAR_PERIOD_COLUMNS,
      ArrowLeft: options.isRtl ? 1 : -1,
      ArrowRight: options.isRtl ? -1 : 1,
      ArrowUp: -CALENDAR_PERIOD_COLUMNS,
      End: CALENDAR_PERIOD_COLUMNS - 1 - options.column,
      Home: -options.column,
      PageDown: options.pageSize,
      PageUp: -options.pageSize,
    };
    return steps[key] ?? null;
  }

  override getState(): Readonly<CalendarState> {
    return this.model.getState();
  }

  syncOptions(options: CalendarModelOptions): void {
    this.model.syncOptions(options);
  }

  isDateDisabled(isoDate: string): boolean {
    return this.model.isDateDisabled(isoDate);
  }

  updateYearMonth(
    nextYear: number,
    nextMonth: number,
    onMonthChange?: (year: number, month: number) => void,
  ): void {
    const normalized = new Date(Date.UTC(nextYear, nextMonth, 1));
    const y = normalized.getUTCFullYear();
    const m = normalized.getUTCMonth();
    this.model.setViewMonth(y, m);
    onMonthChange?.(y, m);
  }

  updateView(nextView: CalendarView, onViewChange?: (view: CalendarView) => void): void {
    const { activeView } = this.getState();
    this.model.setCalendarView(nextView);
    if (nextView !== activeView) {
      onViewChange?.(nextView);
    }
  }

  selectCalendarDate(
    isoDate: string,
    callbacks?: {
      readonly onSelectDate?: ((isoDate: string) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): boolean {
    if (this.model.isDateDisabled(isoDate)) {
      return false;
    }
    callbacks?.onHaptic?.("selection");
    this.model.setFocusedIso(isoDate);
    this.model.setSelectedIso(isoDate);
    callbacks?.onSelectDate?.(isoDate);
    return true;
  }

  navigatePeriod(
    direction: -1 | 1,
    callbacks?: {
      readonly onMonthChange?: ((year: number, month: number) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    callbacks?.onHaptic?.("impactLight");
    this.#pendingFocusIso = null;
    this.model.setNavDirection(direction === 1 ? "left" : "right");
    const state = this.model.getState();
    if (state.activeView === "month") {
      this.updateYearMonth(state.viewYear, state.viewMonth + direction, callbacks?.onMonthChange);
      return;
    }
    if (state.activeView === "year") {
      this.updateYearMonth(state.viewYear + direction, state.viewMonth, callbacks?.onMonthChange);
      return;
    }
    this.updateYearMonth(
      state.viewYear + direction * 10,
      state.viewMonth,
      callbacks?.onMonthChange,
    );
  }

  /** Goes from a month to its days, or from a year to its months, and takes the focus along. */
  openPeriod(
    isoDate: string,
    context: {
      readonly dayNodes: ReadonlyMap<string, unknown>;
      readonly onMonthChange?: ((year: number, month: number) => void) | undefined;
      readonly onViewChange?: ((view: CalendarView) => void) | undefined;
    },
  ): void {
    const parsed = parseIsoDate(isoDate);
    if (parsed === null) {
      return;
    }
    const { activeView, viewMonth } = this.model.getState();
    const isMonth = activeView === "year";
    const node = context.dayNodes.get(isoDate);
    const hasFocus = node !== undefined && DomInteractionController.getActiveElement(node) === node;
    const targetIso = isMonth
      ? this.model.resolveStartDay(parsed.year, parsed.month)
      : formatIsoDate(parsed.year, viewMonth, 1);
    this.updateYearMonth(parsed.year, isMonth ? parsed.month : viewMonth, context.onMonthChange);
    this.updateView(isMonth ? "month" : "year", context.onViewChange);
    if (isMonth) {
      this.model.setFocusedIso(targetIso);
    }
    // The pressed month or year goes away with its view.
    this.#pendingFocusIso = hasFocus ? targetIso : null;
  }

  drillUp(onViewChange?: (view: CalendarView) => void): void {
    this.#pendingFocusIso = null;
    const { activeView } = this.model.getState();
    if (activeView === "month") {
      this.updateView("year", onViewChange);
      return;
    }
    if (activeView === "year") {
      this.updateView("decade", onViewChange);
      return;
    }
    this.updateView("month", onViewChange);
  }

  jumpToday(callbacks: {
    readonly dayNodes: ReadonlyMap<string, unknown>;
    readonly onMonthChange?: ((year: number, month: number) => void) | undefined;
    readonly onViewChange?: ((view: CalendarView) => void) | undefined;
    readonly onSelectDate?: ((isoDate: string) => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    const state = this.model.getState();
    const todayIso = this.model.readToday();
    const parsed = parseIsoDate(todayIso);
    if (parsed === null) {
      return;
    }
    const staysInPlace =
      state.activeView === "month" &&
      parsed.year === state.viewYear &&
      parsed.month === state.viewMonth;
    this.updateYearMonth(parsed.year, parsed.month, callbacks.onMonthChange);
    if (state.activeView !== "month") {
      this.updateView("month", callbacks.onViewChange);
    }
    this.model.setFocusedIso(todayIso);
    const existingNode = callbacks.dayNodes.get(todayIso);
    if (existingNode !== undefined && staysInPlace) {
      DomInteractionController.focusDomElement(existingNode);
    } else {
      this.#pendingFocusIso = todayIso;
    }
    this.selectCalendarDate(todayIso, {
      onSelectDate: callbacks.onSelectDate,
      onHaptic: callbacks.onHaptic,
    });
  }

  handleDayKeyDown(
    isoDate: string,
    event: CalendarKeyEvent,
    context: {
      readonly isRtl: boolean;
      readonly dayNodes: ReadonlyMap<string, unknown>;
      readonly onMonthChange?: ((year: number, month: number) => void) | undefined;
    },
  ): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const state = this.model.getState();
    const horizontalDayDelta = context.isRtl ? -1 : 1;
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
        const offsetFromStart = (dayOfWeek - state.firstDayOfWeek + 7) % 7;
        nextIso = shiftIsoDate(isoDate, -offsetFromStart);
      }
    } else if (event.key === "End") {
      const parsed = parseIsoDate(isoDate);
      if (parsed !== null) {
        const dayOfWeek = new Date(Date.UTC(parsed.year, parsed.month, parsed.day)).getUTCDay();
        const offsetFromStart = (dayOfWeek - state.firstDayOfWeek + 7) % 7;
        nextIso = shiftIsoDate(isoDate, 6 - offsetFromStart);
      }
    } else if (event.key === "PageUp") {
      nextIso = shiftIsoMonth(isoDate, -1);
    } else if (event.key === "PageDown") {
      nextIso = shiftIsoMonth(isoDate, 1);
    }

    if (nextIso === null) {
      return;
    }
    event.preventDefault();

    nextIso = clampIsoDate(nextIso, this.model.getMinDate(), this.model.getMaxDate());
    if (nextIso === isoDate) {
      return;
    }

    this.model.setFocusedIso(nextIso);
    const parsedNext = parseIsoDate(nextIso);
    const changesMonth =
      parsedNext !== null &&
      (parsedNext.year !== state.viewYear || parsedNext.month !== state.viewMonth);
    const existingNode = context.dayNodes.get(nextIso);
    if (existingNode !== undefined && !changesMonth) {
      DomInteractionController.focusDomElement(existingNode);
    } else {
      this.#pendingFocusIso = nextIso;
    }
    if (parsedNext !== null && changesMonth) {
      this.updateYearMonth(parsedNext.year, parsedNext.month, context.onMonthChange);
    }
  }

  /** Moves the focus through the months of a year, or through the years of a decade. */
  handlePeriodKeyDown(
    isoDate: string,
    event: CalendarKeyEvent,
    context: {
      readonly isRtl: boolean;
      readonly dayNodes: ReadonlyMap<string, unknown>;
      readonly onMonthChange?: ((year: number, month: number) => void) | undefined;
    },
  ): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const { activeView, decadeStart, grid, viewMonth, viewYear } = this.model.getState();
    const isYearView = activeView === "year";
    const index = grid.cells.findIndex((cell) => cell.isoDate === isoDate);
    const step = CalendarController.#resolvePeriodStep(event.key, {
      column: index % CALENDAR_PERIOD_COLUMNS,
      isRtl: context.isRtl,
      pageSize: isYearView ? 12 : 10,
    });
    if (step === null) {
      return;
    }
    event.preventDefault();

    const next = parseIsoDate(
      clampIsoDate(
        shiftIsoMonth(isoDate, isYearView ? step : step * 12),
        this.model.getMinDate(),
        this.model.getMaxDate(),
      ),
    );
    if (next === null) {
      return;
    }
    const nextIso = formatIsoDate(next.year, isYearView ? next.month : 0, 1);
    const nextViewYear = isYearView
      ? next.year
      : viewYear + Math.floor(next.year / 10) * 10 - decadeStart;
    if (nextViewYear === viewYear) {
      DomInteractionController.focusDomElement(context.dayNodes.get(nextIso));
      return;
    }
    this.#pendingFocusIso = nextIso;
    this.updateYearMonth(nextViewYear, viewMonth, context.onMonthChange);
  }

  flushPendingFocus(dayNodes: ReadonlyMap<string, unknown>): void {
    const targetIso = this.#pendingFocusIso;
    if (targetIso === null) {
      return;
    }
    const node = dayNodes.get(targetIso);
    if (node !== undefined) {
      this.#pendingFocusIso = null;
      DomInteractionController.focusDomElement(node);
    }
  }

  /** Moves the focus to the day that Tab reaches (the selected one, or today), or to the month. */
  focusCurrentDay(dayNodes: ReadonlyMap<string, unknown>): void {
    DomInteractionController.focusDomElement(dayNodes.get(this.model.getState().tabTargetIso));
  }

  focusPeriod(iso: string): void {
    this.model.setFocusedPeriodIso(iso);
  }

  setHoveredIso(iso: string | null): void {
    this.model.setHoveredIso(iso);
  }

  clearHoveredIso(iso: string): void {
    this.model.clearHoveredIso(iso);
  }

  setActiveFocusIso(iso: string | null): void {
    this.model.setActiveFocusIso(iso);
  }

  clearActiveFocusIso(iso: string): void {
    this.model.clearActiveFocusIso(iso);
  }

  setHoveredPeriodKey(periodKey: string | null): void {
    this.model.setHoveredPeriodKey(periodKey);
  }

  clearHoveredPeriodKey(periodKey: string): void {
    this.model.clearHoveredPeriodKey(periodKey);
  }

  setNavHovered(control: CalendarNavControl | null): void {
    this.model.setNavHovered(control);
  }

  clearNavHovered(control: CalendarNavControl): void {
    this.model.clearNavHovered(control);
  }

  setNavFocused(control: CalendarNavControl | null): void {
    this.model.setNavFocused(control);
  }

  clearNavFocused(control: CalendarNavControl): void {
    this.model.clearNavFocused(control);
  }

  protected override onUnmount(): void {
    this.#pendingFocusIso = null;
  }
}
