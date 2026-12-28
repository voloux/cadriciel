import { CalendarGridBuilder, TemporalModel } from "@voloux/ui/core";

import { calendarMonthNames } from "../constants/calendar_month_names.js";
import { clampIsoDate } from "../utils/clamp_iso_date.js";
import { formatIsoDate } from "../utils/format_iso_date.js";
import { parseIsoDate } from "../utils/parse_iso_date.js";
import { resolveInitialYearMonth } from "../utils/resolve_initial_year_month.js";
import { resolveTodayIso } from "../utils/resolve_today_iso.js";

import type { CalendarGrid } from "@voloux/ui/core";

import type { CalendarModelOptions } from "../types/calendar_model_options.js";
import type { CalendarNavControl } from "../types/calendar_nav_control.js";
import type { CalendarNavDirection } from "../types/calendar_nav_direction.js";
import type { CalendarState } from "../types/calendar_state.js";
import type { CalendarView } from "../types/calendar_view.js";
import type { CalendarWeekRow } from "../types/calendar_week_row.js";

export class CalendarModel extends TemporalModel {
  #calendarState: CalendarState;
  #isSelectedControlled: boolean;
  #controlledValue: string | null | undefined;
  #uncontrolledSelected: string | null;
  #controlledYear: number | undefined;
  #controlledMonth: number | undefined;
  #internalYear: number;
  #internalMonth: number;
  #isViewControlled: boolean;
  #controlledView: CalendarView | undefined;
  #internalView: CalendarView;
  #trackedSelectedDate: string | null;
  /** The month or year that has the focus in the view of a year or of a decade. */
  #focusedPeriodIso: string | null = null;
  #minDate: string | undefined;
  #maxDate: string | undefined;
  #disabledDates: ReadonlySet<string>;
  #isDateDisabled: ((isoDate: string) => boolean) | undefined;
  #rangeStart: string | null | undefined;
  #rangeEnd: string | null | undefined;
  #hoverDate: string | null | undefined;
  #todayDateOverride: string | undefined;
  #timeZone: string | undefined;

  constructor(options: CalendarModelOptions) {
    const isSelectedControlled = options.value !== undefined;
    const uncontrolledSelected = options.defaultValue ?? null;
    const selectedDate = isSelectedControlled ? (options.value ?? null) : uncontrolledSelected;
    const todayIso = resolveTodayIso(options.todayDate, options.timeZone);
    // Without a selection, the calendar starts at today, or at the nearest day that can be chosen.
    const startIso = clampIsoDate(todayIso, options.minDate, options.maxDate);
    const initialYm = resolveInitialYearMonth(options.year, options.month, selectedDate, startIso);
    const activeYear = options.year ?? initialYm.year;
    const activeMonth = options.month ?? initialYm.month;
    const isViewControlled = options.view !== undefined;
    const internalView = options.defaultView ?? "month";
    const activeView = isViewControlled ? (options.view ?? "month") : internalView;
    const firstOfMonth = formatIsoDate(activeYear, activeMonth, 1);
    const focusedIso =
      selectedDate ?? (startIso.startsWith(firstOfMonth.slice(0, 8)) ? startIso : firstOfMonth);

    const grid = CalendarGridBuilder.createCalendarGrid({
      year: activeYear,
      month: activeMonth,
      view: activeView,
      firstDayOfWeek: options.firstDayOfWeek,
      rangeStart: options.rangeStart,
      rangeEnd: options.rangeEnd,
      hoverDate: options.hoverDate,
    });

    const initialCalendarState: CalendarState = {
      viewYear: activeYear,
      viewMonth: activeMonth,
      selectedIso: selectedDate,
      focusedIso,
      open: false,
      activeView,
      navDirection: null,
      hoveredIso: null,
      activeFocusIso: null,
      hoveredPeriodKey: null,
      navHovered: null,
      navFocused: null,
      todayIso,
      firstDayOfWeek: options.firstDayOfWeek,
      grid,
      tabTargetIso: CalendarModel.#resolveTabTargetIso(
        activeYear,
        activeMonth,
        activeView,
        activeView === "month" ? focusedIso : null,
        selectedDate,
        todayIso,
        grid,
      ),
      weekRows: CalendarModel.#buildWeekRows(activeView, grid),
      headerLabel: CalendarModel.#resolveHeaderLabel(activeYear, activeMonth, activeView),
      decadeStart: Math.floor(activeYear / 10) * 10,
    };

    super({
      viewYear: activeYear,
      viewMonth: activeMonth,
      selectedIso: selectedDate,
      focusedIso,
      open: false,
    });

    this.#calendarState = initialCalendarState;
    this.#isSelectedControlled = isSelectedControlled;
    this.#controlledValue = options.value;
    this.#uncontrolledSelected = uncontrolledSelected;
    this.#controlledYear = options.year;
    this.#controlledMonth = options.month;
    this.#internalYear = initialYm.year;
    this.#internalMonth = initialYm.month;
    this.#isViewControlled = isViewControlled;
    this.#controlledView = options.view;
    this.#internalView = internalView;
    this.#trackedSelectedDate = selectedDate;
    this.#minDate = options.minDate;
    this.#maxDate = options.maxDate;
    this.#disabledDates = new Set<string>(options.disabledDates ?? []);
    this.#isDateDisabled = options.isDateDisabled;
    this.#rangeStart = options.rangeStart;
    this.#rangeEnd = options.rangeEnd;
    this.#hoverDate = options.hoverDate;
    this.#todayDateOverride = options.todayDate;
    this.#timeZone = options.timeZone;

    this.syncStateSilent(() => initialCalendarState);
  }

  static #buildWeekRows(activeView: CalendarView, grid: CalendarGrid): readonly CalendarWeekRow[] {
    if (activeView !== "month") {
      return [];
    }
    const rows: CalendarWeekRow[] = [];
    for (let i = 0; i < grid.cells.length; i += 7) {
      const slice = grid.cells.slice(i, i + 7);
      const firstIso = slice[0]?.isoDate ?? String(i);
      rows.push({ key: `week-${firstIso}`, cells: slice });
    }
    return rows;
  }

  static #resolveHeaderLabel(year: number, month: number, view: CalendarView): string {
    if (view === "year") {
      return String(year);
    }
    if (view === "decade") {
      const decadeStart = Math.floor(year / 10) * 10;
      return `${String(decadeStart)}–${String(decadeStart + 9)}`;
    }
    const monthTitle = calendarMonthNames[month] ?? "";
    return `${monthTitle} ${String(year)}`;
  }

  static #resolveTabTargetIso(
    activeYear: number,
    activeMonth: number,
    activeView: CalendarView,
    focusedIso: string | null,
    selectedDate: string | null,
    todayIso: string,
    grid: CalendarGrid,
  ): string {
    const visibleSet = new Set(grid.cells.map((cell) => cell.isoDate));
    const candidate = focusedIso ?? formatIsoDate(activeYear, activeMonth, 1);
    if (visibleSet.has(candidate)) {
      return candidate;
    }
    if (activeView !== "month") {
      return formatIsoDate(activeYear, activeView === "year" ? activeMonth : 0, 1);
    }
    const activeMonthPrefix = formatIsoDate(activeYear, activeMonth, 1).slice(0, 8);
    if (selectedDate?.startsWith(activeMonthPrefix) === true) {
      return selectedDate;
    }
    if (todayIso.startsWith(activeMonthPrefix)) {
      return todayIso;
    }
    return formatIsoDate(activeYear, activeMonth, 1);
  }

  override getState(): Readonly<CalendarState> {
    return this.#calendarState;
  }

  getMinDate(): string | undefined {
    return this.#minDate;
  }

  getMaxDate(): string | undefined {
    return this.#maxDate;
  }

  isDateDisabled(isoDate: string): boolean {
    if (this.#minDate !== undefined && isoDate < this.#minDate) {
      return true;
    }
    if (this.#maxDate !== undefined && isoDate > this.#maxDate) {
      return true;
    }
    if (this.#disabledDates.has(isoDate)) {
      return true;
    }
    if (this.#isDateDisabled?.(isoDate) === true) {
      return true;
    }
    return false;
  }

  /** Today at this moment. The state has the day of the last render, and a page can stay open. */
  readToday(): string {
    return resolveTodayIso(this.#todayDateOverride, this.#timeZone);
  }

  syncOptions(options: CalendarModelOptions): void {
    const prev = this.#calendarState;
    const prevRangeStart = this.#rangeStart;
    const prevRangeEnd = this.#rangeEnd;
    const prevHoverDate = this.#hoverDate;

    this.#isSelectedControlled = options.value !== undefined;
    this.#controlledValue = options.value;
    this.#controlledYear = options.year;
    this.#controlledMonth = options.month;
    this.#isViewControlled = options.view !== undefined;
    this.#controlledView = options.view;
    this.#minDate = options.minDate;
    this.#maxDate = options.maxDate;
    this.#disabledDates = new Set<string>(options.disabledDates ?? []);
    this.#isDateDisabled = options.isDateDisabled;
    this.#rangeStart = options.rangeStart;
    this.#rangeEnd = options.rangeEnd;
    this.#hoverDate = options.hoverDate;
    this.#todayDateOverride = options.todayDate;
    this.#timeZone = options.timeZone;

    const todayIso = this.readToday();
    const selectedDate = this.#isSelectedControlled
      ? (this.#controlledValue ?? null)
      : this.#uncontrolledSelected;

    let nextFocusedIso = prev.focusedIso;
    if (this.#trackedSelectedDate !== selectedDate) {
      this.#trackedSelectedDate = selectedDate;
      const parsedSelected = parseIsoDate(selectedDate);
      if (selectedDate !== null && parsedSelected !== null) {
        nextFocusedIso = selectedDate;
        const visibleSet =
          prev.activeView === "month"
            ? new Set(prev.grid.cells.map((cell) => cell.isoDate))
            : new Set<string>();
        if (!visibleSet.has(selectedDate)) {
          this.#internalYear = parsedSelected.year;
          this.#internalMonth = parsedSelected.month;
        }
      }
    }

    const activeYear = this.#controlledYear ?? this.#internalYear;
    const activeMonth = this.#controlledMonth ?? this.#internalMonth;
    const activeView = this.#isViewControlled
      ? (this.#controlledView ?? "month")
      : this.#internalView;
    const firstDayOfWeek = options.firstDayOfWeek;

    const gridChanged =
      prev.viewYear !== activeYear ||
      prev.viewMonth !== activeMonth ||
      prev.activeView !== activeView ||
      prev.firstDayOfWeek !== firstDayOfWeek ||
      prevRangeStart !== this.#rangeStart ||
      prevRangeEnd !== this.#rangeEnd ||
      prevHoverDate !== this.#hoverDate;

    const grid = gridChanged
      ? CalendarGridBuilder.createCalendarGrid({
          year: activeYear,
          month: activeMonth,
          view: activeView,
          firstDayOfWeek,
          rangeStart: this.#rangeStart,
          rangeEnd: this.#rangeEnd,
          hoverDate: this.#hoverDate,
        })
      : prev.grid;

    const tabTargetIso = CalendarModel.#resolveTabTargetIso(
      activeYear,
      activeMonth,
      activeView,
      activeView === "month" ? nextFocusedIso : this.#focusedPeriodIso,
      selectedDate,
      todayIso,
      grid,
    );

    if (
      !gridChanged &&
      prev.selectedIso === selectedDate &&
      prev.focusedIso === nextFocusedIso &&
      prev.todayIso === todayIso &&
      prev.tabTargetIso === tabTargetIso
    ) {
      return;
    }

    const next: CalendarState = {
      ...prev,
      viewYear: activeYear,
      viewMonth: activeMonth,
      selectedIso: selectedDate,
      focusedIso: nextFocusedIso,
      activeView,
      todayIso,
      firstDayOfWeek,
      grid,
      tabTargetIso,
      weekRows: gridChanged ? CalendarModel.#buildWeekRows(activeView, grid) : prev.weekRows,
      headerLabel: CalendarModel.#resolveHeaderLabel(activeYear, activeMonth, activeView),
      decadeStart: Math.floor(activeYear / 10) * 10,
    };
    this.#calendarState = next;
    this.syncStateSilent(() => next);
  }

  override setViewMonth(year: number, month: number): void {
    const normalized = new Date(Date.UTC(year, month, 1));
    const nextYear = normalized.getUTCFullYear();
    const nextMonth = normalized.getUTCMonth();
    if (this.#controlledYear === undefined) {
      this.#internalYear = nextYear;
    }
    if (this.#controlledMonth === undefined) {
      this.#internalMonth = nextMonth;
    }
    const activeYear = this.#controlledYear ?? this.#internalYear;
    const activeMonth = this.#controlledMonth ?? this.#internalMonth;
    this.#focusedPeriodIso = null;
    this.#commitCalendarPatch({ viewYear: activeYear, viewMonth: activeMonth }, true);
  }

  override setSelectedIso(iso: string | null): void {
    if (!this.#isSelectedControlled) {
      this.#uncontrolledSelected = iso;
    }
    const selectedDate = this.#isSelectedControlled
      ? (this.#controlledValue ?? null)
      : this.#uncontrolledSelected;
    this.#trackedSelectedDate = selectedDate;
    this.#commitCalendarPatch({ selectedIso: selectedDate }, false);
  }

  override setFocusedIso(iso: string | null): void {
    this.#commitCalendarPatch({ focusedIso: iso }, false);
  }

  setCalendarView(nextView: CalendarView): void {
    if (!this.#isViewControlled) {
      this.#internalView = nextView;
    }
    const activeView = this.#isViewControlled
      ? (this.#controlledView ?? "month")
      : this.#internalView;
    this.#focusedPeriodIso = null;
    this.#commitCalendarPatch({ activeView, navDirection: null }, true);
  }

  /** Tab reaches this month or year, for as long as the view shows it. */
  setFocusedPeriodIso(iso: string): void {
    if (this.#focusedPeriodIso === iso) {
      return;
    }
    this.#focusedPeriodIso = iso;
    this.#commitCalendarPatch({}, false);
  }

  /** The day of a month to start from: the selected one, or today, or the first that is allowed. */
  resolveStartDay(year: number, month: number): string {
    const { selectedIso, todayIso } = this.#calendarState;
    const firstDay = formatIsoDate(year, month, 1);
    const prefix = firstDay.slice(0, 8);
    const known = [selectedIso, todayIso].find((iso) => iso?.startsWith(prefix) === true);
    const allowed = clampIsoDate(firstDay, this.#minDate, this.#maxDate);
    return known ?? (allowed.startsWith(prefix) ? allowed : firstDay);
  }

  setNavDirection(direction: CalendarNavDirection): void {
    if (this.#calendarState.navDirection === direction) {
      return;
    }
    this.#commitCalendarPatch({ navDirection: direction }, false);
  }

  setHoveredIso(iso: string | null): void {
    if (this.#calendarState.hoveredIso === iso) {
      return;
    }
    this.#commitCalendarPatch({ hoveredIso: iso }, false);
  }

  clearHoveredIso(iso: string): void {
    if (this.#calendarState.hoveredIso !== iso) {
      return;
    }
    this.#commitCalendarPatch({ hoveredIso: null }, false);
  }

  setActiveFocusIso(iso: string | null): void {
    if (this.#calendarState.activeFocusIso === iso) {
      return;
    }
    this.#commitCalendarPatch({ activeFocusIso: iso }, false);
  }

  clearActiveFocusIso(iso: string): void {
    if (this.#calendarState.activeFocusIso !== iso) {
      return;
    }
    this.#commitCalendarPatch({ activeFocusIso: null }, false);
  }

  setHoveredPeriodKey(periodKey: string | null): void {
    if (this.#calendarState.hoveredPeriodKey === periodKey) {
      return;
    }
    this.#commitCalendarPatch({ hoveredPeriodKey: periodKey }, false);
  }

  clearHoveredPeriodKey(periodKey: string): void {
    if (this.#calendarState.hoveredPeriodKey !== periodKey) {
      return;
    }
    this.#commitCalendarPatch({ hoveredPeriodKey: null }, false);
  }

  setNavHovered(control: CalendarNavControl | null): void {
    if (this.#calendarState.navHovered === control) {
      return;
    }
    this.#commitCalendarPatch({ navHovered: control }, false);
  }

  clearNavHovered(control: CalendarNavControl): void {
    if (this.#calendarState.navHovered !== control) {
      return;
    }
    this.#commitCalendarPatch({ navHovered: null }, false);
  }

  setNavFocused(control: CalendarNavControl | null): void {
    if (this.#calendarState.navFocused === control) {
      return;
    }
    this.#commitCalendarPatch({ navFocused: control }, false);
  }

  clearNavFocused(control: CalendarNavControl): void {
    if (this.#calendarState.navFocused !== control) {
      return;
    }
    this.#commitCalendarPatch({ navFocused: null }, false);
  }

  #commitCalendarPatch(patch: Partial<CalendarState>, rebuildGrid: boolean): void {
    const prev = this.#calendarState;
    const viewYear = patch.viewYear ?? prev.viewYear;
    const viewMonth = patch.viewMonth ?? prev.viewMonth;
    const activeView = patch.activeView ?? prev.activeView;
    const selectedIso = patch.selectedIso !== undefined ? patch.selectedIso : prev.selectedIso;
    const focusedIso = patch.focusedIso !== undefined ? patch.focusedIso : prev.focusedIso;

    const shouldRebuild =
      rebuildGrid ||
      viewYear !== prev.viewYear ||
      viewMonth !== prev.viewMonth ||
      activeView !== prev.activeView;

    const grid = shouldRebuild
      ? CalendarGridBuilder.createCalendarGrid({
          year: viewYear,
          month: viewMonth,
          view: activeView,
          firstDayOfWeek: prev.firstDayOfWeek,
          rangeStart: this.#rangeStart,
          rangeEnd: this.#rangeEnd,
          hoverDate: this.#hoverDate,
        })
      : prev.grid;

    const next: CalendarState = {
      ...prev,
      ...patch,
      viewYear,
      viewMonth,
      activeView,
      selectedIso,
      focusedIso,
      grid,
      tabTargetIso: CalendarModel.#resolveTabTargetIso(
        viewYear,
        viewMonth,
        activeView,
        activeView === "month" ? focusedIso : this.#focusedPeriodIso,
        selectedIso,
        prev.todayIso,
        grid,
      ),
      weekRows: shouldRebuild ? CalendarModel.#buildWeekRows(activeView, grid) : prev.weekRows,
      headerLabel: CalendarModel.#resolveHeaderLabel(viewYear, viewMonth, activeView),
      decadeStart: Math.floor(viewYear / 10) * 10,
    };

    this.#calendarState = next;
    this.setState(next);
  }
}
