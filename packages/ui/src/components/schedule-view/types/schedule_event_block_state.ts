export interface ScheduleEventBlockState {
  readonly liveStartMinutes: number | null;
  readonly liveDurationMinutes: number | null;
  readonly isMoving: boolean;
}
