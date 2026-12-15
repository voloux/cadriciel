export interface ScheduleSlotRequest {
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly dayIndex: number;
}
