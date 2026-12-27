import type { ScheduleEvent } from "./schedule_event.js";
import type { ScheduleViewMode } from "./schedule_view_mode.js";

export interface ScheduleViewModelOptions {
  readonly events: readonly ScheduleEvent[];
  readonly view?: ScheduleViewMode | undefined;
  readonly defaultView?: ScheduleViewMode | undefined;
  readonly startHour?: number | undefined;
  readonly endHour?: number | undefined;
  readonly snapIntervalMinutes?: number | undefined;
  readonly dayLabels?: readonly string[] | undefined;
  readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly timeZone?: string | undefined;
}
