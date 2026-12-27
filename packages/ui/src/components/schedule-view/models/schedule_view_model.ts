import { ScheduleOverlapSolver, TemporalModel } from "@voloux/ui/core";

import { resolveTodayIso } from "../../calendar/index.js";
import { defaultScheduleDays } from "../constants/default_schedule_days.js";
import { sundayFirstDays } from "../constants/sunday_first_days.js";

import type { ScheduleLayoutItem } from "@voloux/ui/core";

import type { ScheduleCreateDragState } from "../types/schedule_create_drag_state.js";
import type { ScheduleDayColumn } from "../types/schedule_day_column.js";
import type { ScheduleEvent } from "../types/schedule_event.js";
import type { ScheduleViewMode } from "../types/schedule_view_mode.js";
import type { ScheduleViewModelOptions } from "../types/schedule_view_model_options.js";
import type { ScheduleViewState } from "../types/schedule_view_state.js";

export class ScheduleViewModel extends TemporalModel {
  #scheduleState: ScheduleViewState;
  #isViewControlled: boolean;
  #controlledView: ScheduleViewMode | undefined;
  #internalView: ScheduleViewMode;
  #events: readonly ScheduleEvent[];
  #customDayLabels: readonly string[] | undefined;
  #firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;

  constructor(options: ScheduleViewModelOptions) {
    const isViewControlled = options.view !== undefined;
    const internalView = options.defaultView ?? "day";
    const activeView = isViewControlled ? (options.view ?? "day") : internalView;
    const startHour = Math.max(0, Math.min(23, Math.floor(options.startHour ?? 8)));
    const endHour = Math.max(startHour + 1, Math.min(24, Math.floor(options.endHour ?? 18)));
    const snapInterval = options.snapIntervalMinutes ?? 15;
    const dayLabels = ScheduleViewModel.#resolveDayLabels(
      options.dayLabels,
      options.firstDayOfWeek,
    );
    const hours = ScheduleViewModel.#buildHours(startHour, endHour);
    const dayColumns = ScheduleViewModel.#buildDayColumns(activeView, 0, dayLabels);
    const layoutByDay = ScheduleViewModel.#buildLayoutByDay(
      dayColumns,
      options.events,
      snapInterval,
    );
    const sortedAgendaEvents = ScheduleViewModel.#sortAgendaEvents(options.events);
    const eventsById = ScheduleViewModel.#indexEventsById(options.events);

    const initialState: ScheduleViewState = {
      viewYear: 1970,
      viewMonth: 0,
      selectedIso: null,
      focusedIso: null,
      open: false,
      activeView,
      activeDayIndex: 0,
      hoveredEventId: null,
      movingEventId: null,
      focusedTabIdx: null,
      createDrag: null,
      currentDayOfWeek: ScheduleViewModel.#resolveDayOfWeek(options.timeZone),
      hasRoomForWeek: true,
      startHour,
      endHour,
      snapInterval,
      dayLabels,
      hours,
      dayColumns,
      layoutByDay,
      sortedAgendaEvents,
      eventsById,
    };

    super({ viewYear: 1970, viewMonth: 0, selectedIso: null, focusedIso: null, open: false });

    this.#scheduleState = initialState;
    this.#isViewControlled = isViewControlled;
    this.#controlledView = options.view;
    this.#internalView = internalView;
    this.#events = options.events;
    this.#customDayLabels = options.dayLabels;
    this.#firstDayOfWeek = options.firstDayOfWeek;

    this.syncStateSilent(() => initialState);
  }

  /** The weekday of today, `0` for Sunday. */
  static #resolveDayOfWeek(timeZone: string | undefined): number {
    return new Date(resolveTodayIso(undefined, timeZone)).getUTCDay();
  }

  static #resolveDayLabels(
    customDayLabels: readonly string[] | undefined,
    firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6,
  ): readonly string[] {
    if (customDayLabels !== undefined) {
      return customDayLabels;
    }
    if (firstDayOfWeek === 1) {
      return defaultScheduleDays;
    }
    const rotated: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const label = sundayFirstDays[(firstDayOfWeek + i) % 7];
      if (label !== undefined) {
        rotated.push(label);
      }
    }
    return rotated;
  }

  static #buildHours(startHour: number, endHour: number): readonly number[] {
    const list: number[] = [];
    for (let h = startHour; h < endHour; h += 1) {
      list.push(h);
    }
    return list;
  }

  static #buildDayColumns(
    activeView: ScheduleViewMode,
    activeDayIndex: number,
    dayLabels: readonly string[],
  ): readonly ScheduleDayColumn[] {
    const columns: ScheduleDayColumn[] = [];
    if (activeView === "week") {
      for (let d = 0; d < dayLabels.length; d += 1) {
        const label = dayLabels[d] ?? `Day ${String(d + 1)}`;
        columns.push({ dayIndex: d, label, key: `day-col-${String(d)}` });
      }
      return columns;
    }
    const clampedDay = Math.max(0, Math.min(Math.max(0, dayLabels.length - 1), activeDayIndex));
    const label = dayLabels[clampedDay] ?? `Day ${String(clampedDay + 1)}`;
    columns.push({ dayIndex: clampedDay, label, key: `day-col-${String(clampedDay)}` });
    return columns;
  }

  static #buildLayoutByDay(
    dayColumns: readonly ScheduleDayColumn[],
    events: readonly ScheduleEvent[],
    snapInterval: number,
  ): ReadonlyMap<number, readonly ScheduleLayoutItem[]> {
    const map = new Map<number, readonly ScheduleLayoutItem[]>();
    for (const col of dayColumns) {
      const dayEvents = events.filter((event) => (event.dayIndex ?? 0) === col.dayIndex);
      map.set(
        col.dayIndex,
        ScheduleOverlapSolver.partitionScheduleOverlaps(dayEvents, {
          snapIntervalMinutes: snapInterval,
        }),
      );
    }
    return map;
  }

  static #sortAgendaEvents(events: readonly ScheduleEvent[]): readonly ScheduleEvent[] {
    const sorted = [...events];
    sorted.sort((a, b) => {
      const dayA = a.dayIndex ?? 0;
      const dayB = b.dayIndex ?? 0;
      if (dayA !== dayB) {
        return dayA - dayB;
      }
      return a.startMinutes - b.startMinutes;
    });
    return sorted;
  }

  static #indexEventsById(events: readonly ScheduleEvent[]): ReadonlyMap<string, ScheduleEvent> {
    const map = new Map<string, ScheduleEvent>();
    for (const event of events) {
      map.set(event.id, event);
    }
    return map;
  }

  override getState(): Readonly<ScheduleViewState> {
    return this.#scheduleState;
  }

  syncOptions(options: ScheduleViewModelOptions): void {
    const prev = this.#scheduleState;
    const prevEvents = this.#events;
    const prevCustomLabels = this.#customDayLabels;
    const prevFirstDay = this.#firstDayOfWeek;

    this.#isViewControlled = options.view !== undefined;
    this.#controlledView = options.view;
    this.#events = options.events;
    this.#customDayLabels = options.dayLabels;
    this.#firstDayOfWeek = options.firstDayOfWeek;

    const activeView = this.#isViewControlled
      ? (this.#controlledView ?? "day")
      : this.#internalView;
    const startHour = Math.max(0, Math.min(23, Math.floor(options.startHour ?? 8)));
    const endHour = Math.max(startHour + 1, Math.min(24, Math.floor(options.endHour ?? 18)));
    const snapInterval = options.snapIntervalMinutes ?? 15;

    const labelsChanged =
      prevCustomLabels !== options.dayLabels || prevFirstDay !== options.firstDayOfWeek;
    const eventsChanged = prevEvents !== options.events;
    const hoursChanged = prev.startHour !== startHour || prev.endHour !== endHour;
    const viewChanged = prev.activeView !== activeView;
    const snapChanged = prev.snapInterval !== snapInterval;
    // Not only once, as a page can stay open over midnight.
    const currentDayOfWeek = ScheduleViewModel.#resolveDayOfWeek(options.timeZone);
    const dayChanged = prev.currentDayOfWeek !== currentDayOfWeek;

    if (
      !labelsChanged &&
      !eventsChanged &&
      !hoursChanged &&
      !viewChanged &&
      !snapChanged &&
      !dayChanged
    ) {
      return;
    }

    const dayLabels = labelsChanged
      ? ScheduleViewModel.#resolveDayLabels(options.dayLabels, options.firstDayOfWeek)
      : prev.dayLabels;
    const hours = hoursChanged ? ScheduleViewModel.#buildHours(startHour, endHour) : prev.hours;
    const dayColumns =
      viewChanged || labelsChanged
        ? ScheduleViewModel.#buildDayColumns(activeView, prev.activeDayIndex, dayLabels)
        : prev.dayColumns;
    const layoutByDay =
      viewChanged || labelsChanged || eventsChanged || snapChanged
        ? ScheduleViewModel.#buildLayoutByDay(dayColumns, options.events, snapInterval)
        : prev.layoutByDay;
    const sortedAgendaEvents = eventsChanged
      ? ScheduleViewModel.#sortAgendaEvents(options.events)
      : prev.sortedAgendaEvents;
    const eventsById = eventsChanged
      ? ScheduleViewModel.#indexEventsById(options.events)
      : prev.eventsById;

    const next: ScheduleViewState = {
      ...prev,
      activeView,
      currentDayOfWeek,
      startHour,
      endHour,
      snapInterval,
      dayLabels,
      hours,
      dayColumns,
      layoutByDay,
      sortedAgendaEvents,
      eventsById,
    };
    this.#scheduleState = next;
    this.syncStateSilent(() => next);
  }

  setViewMode(nextView: ScheduleViewMode): void {
    if (!this.#isViewControlled) {
      this.#internalView = nextView;
    }
    const activeView = this.#isViewControlled
      ? (this.#controlledView ?? "day")
      : this.#internalView;
    if (activeView === this.#scheduleState.activeView) {
      return;
    }
    const dayColumns = ScheduleViewModel.#buildDayColumns(
      activeView,
      this.#scheduleState.activeDayIndex,
      this.#scheduleState.dayLabels,
    );
    const layoutByDay = ScheduleViewModel.#buildLayoutByDay(
      dayColumns,
      this.#events,
      this.#scheduleState.snapInterval,
    );
    this.#commitPatch({ activeView, dayColumns, layoutByDay });
  }

  shiftActiveDay(delta: number): void {
    const prev = this.#scheduleState;
    if (prev.dayLabels.length <= 1) {
      return;
    }
    const nextDayIndex =
      (prev.activeDayIndex + delta + prev.dayLabels.length) % prev.dayLabels.length;
    const dayColumns = ScheduleViewModel.#buildDayColumns(
      prev.activeView,
      nextDayIndex,
      prev.dayLabels,
    );
    const layoutByDay = ScheduleViewModel.#buildLayoutByDay(
      dayColumns,
      this.#events,
      prev.snapInterval,
    );
    this.#commitPatch({ activeDayIndex: nextDayIndex, dayColumns, layoutByDay });
  }

  setHoveredEventId(eventId: string | null): void {
    if (this.#scheduleState.hoveredEventId === eventId) {
      return;
    }
    this.#commitPatch({ hoveredEventId: eventId });
  }

  clearHoveredEventId(eventId: string): void {
    if (this.#scheduleState.hoveredEventId !== eventId) {
      return;
    }
    this.#commitPatch({ hoveredEventId: null });
  }

  setMovingEventId(eventId: string | null): void {
    this.#commitPatch({ movingEventId: eventId });
  }

  setFocusedTabIdx(idx: number | null): void {
    if (this.#scheduleState.focusedTabIdx === idx) {
      return;
    }
    this.#commitPatch({ focusedTabIdx: idx });
  }

  clearFocusedTabIdx(idx: number): void {
    if (this.#scheduleState.focusedTabIdx !== idx) {
      return;
    }
    this.#commitPatch({ focusedTabIdx: null });
  }

  setCreateDrag(createDrag: ScheduleCreateDragState | null): void {
    this.#commitPatch({ createDrag });
  }

  /** How many events stand next to each other on a day, at most. */
  countLanes(): number {
    const items = [...this.#scheduleState.layoutByDay.values()].flat();
    return items.reduce((most, item) => Math.max(most, item.totalColumns), 1);
  }

  setHasRoomForWeek(hasRoomForWeek: boolean): void {
    if (this.#scheduleState.hasRoomForWeek !== hasRoomForWeek) {
      this.#commitPatch({ hasRoomForWeek });
    }
  }

  #commitPatch(patch: Partial<ScheduleViewState>): void {
    const next: ScheduleViewState = { ...this.#scheduleState, ...patch };
    this.#scheduleState = next;
    this.setState(next);
  }
}
