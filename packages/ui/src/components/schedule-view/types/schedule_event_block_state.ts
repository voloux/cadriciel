export interface ScheduleEventBlockState {
  readonly liveStartMinutes: number | null;
  readonly liveDurationMinutes: number | null;
  /** How far the block stands from its own day while it is dragged to another one, in pixels. */
  readonly liveShiftPx: number;
  readonly isMoving: boolean;
}
