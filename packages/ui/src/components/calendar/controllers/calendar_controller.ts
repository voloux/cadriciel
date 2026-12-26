import { TemporalController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { CalendarModel } from "../models/calendar_model.js";
import { clampIsoDate } from "../utils/clamp_iso_date.js";
import { formatIsoDate } from "../utils/format_iso_date.js";
import { parseIsoDate } from "../utils/parse_iso_date.js";
import { shiftIsoDate } from "../utils/shift_iso_date.js";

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

  drillUp(onViewChange?: (view: CalendarView) => void): void {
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
    const parsed = parseIsoDate(state.todayIso);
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
    this.model.setFocusedIso(state.todayIso);
    const existingNode = callbacks.dayNodes.get(state.todayIso);
    if (existingNode !== undefined && staysInPlace) {
      DomInteractionController.focusDomElement(existingNode);
    } else {
      this.#pendingFocusIso = state.todayIso;
    }
    this.selectCalendarDate(state.todayIso, {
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

  /** Moves the focus to the day that Tab reaches: the selected one, or today. */
  focusCurrentDay(dayNodes: ReadonlyMap<string, unknown>): void {
    DomInteractionController.focusDomElement(dayNodes.get(this.model.getState().tabTargetIso));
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
