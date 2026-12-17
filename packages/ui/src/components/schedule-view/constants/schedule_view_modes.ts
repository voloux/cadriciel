import type { ScheduleViewMode } from "../types/schedule_view_mode.js";

export const scheduleViewModes: ReadonlyArray<{
  readonly id: ScheduleViewMode;
  readonly label: string;
}> = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "agenda", label: "Agenda" },
];
