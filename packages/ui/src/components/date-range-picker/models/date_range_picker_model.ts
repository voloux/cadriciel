import { TemporalModel } from "@voloux/ui/core";

import {
  calendarMonthNames,
  clampIsoDate,
  parseIsoDate,
  resolveInitialYearMonth,
  resolveTodayIso,
} from "../../calendar/index.js";

import type { CalendarView } from "../../calendar/index.js";
import type { DateRangePickerModelOptions } from "../types/date_range_picker_model_options.js";
import type { DateRangePickerNavControl } from "../types/date_range_picker_nav_control.js";
import type { DateRangePickerState } from "../types/date_range_picker_state.js";
import type { DateRangeValue } from "../types/date_range_value.js";

export class DateRangePickerModel extends TemporalModel {
  #rangeState: DateRangePickerState;
  #isControlled: boolean;
  #controlledRange: DateRangeValue | undefined;
  #uncontrolledRange: DateRangeValue;
  #requestedRange: DateRangeValue | undefined;
  #minDate: string | undefined;
  #maxDate: string | undefined;
  #referenceDate: string | undefined;
  #timeZone: string | undefined;

  constructor(options: DateRangePickerModelOptions = {}) {
    const isControlled = options.value !== undefined;
    const uncontrolledRange = options.defaultValue ?? { start: null, end: null };
    const range = isControlled ? (options.value ?? { start: null, end: null }) : uncontrolledRange;
    const todayIso = resolveTodayIso(options.referenceDate, options.timeZone);
    // Without a selection, the months start at today, or at the nearest day that can be chosen.
    const initialYm = resolveInitialYearMonth(
      undefined,
      undefined,
      range.start,
      clampIsoDate(todayIso, options.minDate, options.maxDate),
    );
    const rightDate = new Date(Date.UTC(initialYm.year, initialYm.month + 1, 1));
    const rightYear = rightDate.getUTCFullYear();
    const rightMonth = rightDate.getUTCMonth();

    const initialState: DateRangePickerState = {
      viewYear: initialYm.year,
      viewMonth: initialYm.month,
      selectedIso: range.start,
      focusedIso: range.start,
      open: false,
      range,
      leftYear: initialYm.year,
      leftMonth: initialYm.month,
      rightYear,
      rightMonth,
      leftView: "month",
      rightView: "month",
      navDirection: null,
      navEpoch: 0,
      hoverDate: null,
      dragPreview: null,
      navHovered: null,
      navFocused: null,
      todayIso,
      leftTitle: DateRangePickerModel.#formatHeaderTitle(initialYm.year, initialYm.month, "month"),
      rightTitle: DateRangePickerModel.#formatHeaderTitle(rightYear, rightMonth, "month"),
    };

    super({
      viewYear: initialYm.year,
      viewMonth: initialYm.month,
      selectedIso: range.start,
      focusedIso: range.start,
      open: false,
    });

    this.#rangeState = initialState;
    this.#isControlled = isControlled;
    this.#controlledRange = options.value;
    this.#uncontrolledRange = uncontrolledRange;
    this.#minDate = options.minDate;
    this.#maxDate = options.maxDate;
    this.#referenceDate = options.referenceDate;
    this.#timeZone = options.timeZone;

    this.syncStateSilent(() => initialState);
  }

  static nextCalendarView(view: CalendarView): CalendarView {
    if (view === "month") {
      return "year";
    }
    if (view === "year") {
      return "decade";
    }
    return "month";
  }

  static #formatHeaderTitle(year: number, month: number, view: CalendarView): string {
    if (view === "year") {
      return String(year);
    }
    if (view === "decade") {
      const start = Math.floor(year / 10) * 10;
      return `${String(start)}–${String(start + 9)}`;
    }
    return `${calendarMonthNames[month] ?? ""} ${String(year)}`;
  }

  override getState(): Readonly<DateRangePickerState> {
    return this.#rangeState;
  }

  getMinDate(): string | undefined {
    return this.#minDate;
  }

  getMaxDate(): string | undefined {
    return this.#maxDate;
  }

  /** The part of a range that `minDate` and `maxDate` allow, or `null` when they allow none. */
  resolveAllowedRange(range: {
    readonly start: string;
    readonly end: string;
  }): { readonly start: string; readonly end: string } | null {
    const [first, last] =
      range.start <= range.end ? [range.start, range.end] : [range.end, range.start];
    const start = this.#minDate !== undefined && first < this.#minDate ? this.#minDate : first;
    const end = this.#maxDate !== undefined && last > this.#maxDate ? this.#maxDate : last;
    return start > end ? null : { start, end };
  }

  syncOptions(options: DateRangePickerModelOptions): void {
    const prev = this.#rangeState;
    const isTodayStable =
      this.#referenceDate === options.referenceDate && this.#timeZone === options.timeZone;

    this.#isControlled = options.value !== undefined;
    this.#controlledRange = options.value;
    this.#minDate = options.minDate;
    this.#maxDate = options.maxDate;
    this.#referenceDate = options.referenceDate;
    this.#timeZone = options.timeZone;

    const range = this.#isControlled
      ? (this.#controlledRange ?? { start: null, end: null })
      : this.#uncontrolledRange;
    const todayIso = isTodayStable
      ? prev.todayIso
      : resolveTodayIso(options.referenceDate, options.timeZone);

    if (
      prev.range.start === range.start &&
      prev.range.end === range.end &&
      prev.todayIso === todayIso
    ) {
      return;
    }

    const next = this.#derive({
      range,
      selectedIso: range.start,
      todayIso,
      ...this.#findMonthsOf(range),
    });
    this.#rangeState = next;
    this.syncStateSilent(() => next);
  }

  setRange(nextRange: DateRangeValue): void {
    this.#requestedRange = nextRange;
    if (!this.#isControlled) {
      this.#uncontrolledRange = nextRange;
    }
    const range = this.#isControlled
      ? (this.#controlledRange ?? { start: null, end: null })
      : this.#uncontrolledRange;
    this.#commitPatch({ range, selectedIso: range.start, focusedIso: range.start });
  }

  override setViewMonth(year: number, month: number): void {
    const normalized = new Date(Date.UTC(year, month, 1));
    const leftYear = normalized.getUTCFullYear();
    const leftMonth = normalized.getUTCMonth();
    this.#commitPatch({ viewYear: leftYear, viewMonth: leftMonth, leftYear, leftMonth });
  }

  shiftLeftMonth(delta: -1 | 1): void {
    const prev = this.#rangeState;
    const shifted = new Date(Date.UTC(prev.leftYear, prev.leftMonth + delta, 1));
    const leftYear = shifted.getUTCFullYear();
    const leftMonth = shifted.getUTCMonth();
    this.#commitPatch({
      viewYear: leftYear,
      viewMonth: leftMonth,
      leftYear,
      leftMonth,
      navDirection: delta === 1 ? "left" : "right",
      navEpoch: prev.navEpoch + 1,
    });
  }

  setLeftView(view: CalendarView, clearNavDirection = false): void {
    this.#commitPatch({
      leftView: view,
      navDirection: clearNavDirection ? null : this.#rangeState.navDirection,
    });
  }

  setRightView(view: CalendarView, clearNavDirection = false): void {
    this.#commitPatch({
      rightView: view,
      navDirection: clearNavDirection ? null : this.#rangeState.navDirection,
    });
  }

  setHoverDate(hoverDate: string | null): void {
    if (this.#rangeState.hoverDate === hoverDate) {
      return;
    }
    this.#commitPatch({ hoverDate });
  }

  setDragPreview(dragPreview: { readonly start: string; readonly end: string } | null): void {
    const prev = this.#rangeState.dragPreview;
    if (
      prev === dragPreview ||
      (prev !== null &&
        dragPreview !== null &&
        prev.start === dragPreview.start &&
        prev.end === dragPreview.end)
    ) {
      return;
    }
    this.#commitPatch({ dragPreview });
  }

  setNavHovered(control: DateRangePickerNavControl | null): void {
    if (this.#rangeState.navHovered === control) {
      return;
    }
    this.#commitPatch({ navHovered: control });
  }

  clearNavHovered(control: DateRangePickerNavControl): void {
    if (this.#rangeState.navHovered !== control) {
      return;
    }
    this.#commitPatch({ navHovered: null });
  }

  setNavFocused(control: DateRangePickerNavControl | null): void {
    if (this.#rangeState.navFocused === control) {
      return;
    }
    this.#commitPatch({ navFocused: control });
  }

  clearNavFocused(control: DateRangePickerNavControl): void {
    if (this.#rangeState.navFocused !== control) {
      return;
    }
    this.#commitPatch({ navFocused: null });
  }

  /** Where a range is that the app has set. Nothing, if the user has just chosen or can see it. */
  #findMonthsOf(range: DateRangeValue): Partial<DateRangePickerState> {
    const requested = this.#requestedRange;
    if (requested?.start === range.start && requested.end === range.end) {
      return {};
    }
    const shownMonth = this.#rangeState.leftYear * 12 + this.#rangeState.leftMonth;
    const months = [parseIsoDate(range.start), parseIsoDate(range.end)].flatMap((date) =>
      date === null ? [] : [date.year * 12 + date.month],
    );
    const firstMonth = months[0];
    if (
      firstMonth === undefined ||
      months.some((month) => month === shownMonth || month === shownMonth + 1)
    ) {
      return {};
    }
    const leftYear = Math.floor(firstMonth / 12);
    const leftMonth = firstMonth % 12;
    return { viewYear: leftYear, viewMonth: leftMonth, leftYear, leftMonth };
  }

  #derive(patch: Partial<DateRangePickerState>): DateRangePickerState {
    const prev = this.#rangeState;
    const leftYear = patch.leftYear ?? prev.leftYear;
    const leftMonth = patch.leftMonth ?? prev.leftMonth;
    const rightDate = new Date(Date.UTC(leftYear, leftMonth + 1, 1));
    const rightYear = rightDate.getUTCFullYear();
    const rightMonth = rightDate.getUTCMonth();
    const leftView = patch.leftView ?? prev.leftView;
    const rightView = patch.rightView ?? prev.rightView;

    return {
      ...prev,
      ...patch,
      leftYear,
      leftMonth,
      rightYear,
      rightMonth,
      leftView,
      rightView,
      leftTitle: DateRangePickerModel.#formatHeaderTitle(leftYear, leftMonth, leftView),
      rightTitle: DateRangePickerModel.#formatHeaderTitle(rightYear, rightMonth, rightView),
    };
  }

  #commitPatch(patch: Partial<DateRangePickerState>): void {
    const next = this.#derive(patch);
    this.#rangeState = next;
    this.setState(next);
  }
}
