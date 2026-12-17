export interface ScheduleLayoutItem {
  readonly id: string;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly column: number;
  readonly totalColumns: number;
}
