import type { ScheduleLayoutItem, TemporalState } from "@voloux/ui/core";

import type { ScheduleCreateDragState } from "./schedule_create_drag_state.js";
import type { ScheduleDayColumn } from "./schedule_day_column.js";
import type { ScheduleEvent } from "./schedule_event.js";
import type { ScheduleViewMode } from "./schedule_view_mode.js";

export interface ScheduleViewState extends TemporalState {
  readonly activeView: ScheduleViewMode;
  readonly activeDayIndex: number;
  readonly hoveredEventId: string | null;
  readonly movingEventId: string | null;
  readonly focusedTabIdx: number | null;
  readonly createDrag: ScheduleCreateDragState | null;
  readonly currentDayOfWeek: number;
  /** Whether all days of a week fit next to each other, which is assumed until they are measured. */
  readonly hasRoomForWeek: boolean;
  readonly startHour: number;
  readonly endHour: number;
  readonly snapInterval: number;
  readonly dayLabels: readonly string[];
  readonly hours: readonly number[];
  readonly dayColumns: readonly ScheduleDayColumn[];
  readonly layoutByDay: ReadonlyMap<number, readonly ScheduleLayoutItem[]>;
  readonly sortedAgendaEvents: readonly ScheduleEvent[];
  readonly eventsById: ReadonlyMap<string, ScheduleEvent>;
}
