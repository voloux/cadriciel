import type { ScheduleEvent } from "./schedule_event.js";

export interface SchedulePendingFocus {
  readonly eventId: string;
  readonly sourceEvents: readonly ScheduleEvent[];
  readonly requestedAt: number;
}
