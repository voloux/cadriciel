export interface ScheduleCreateDragState {
  readonly pointerId: number;
  readonly dayIndex: number;
  readonly anchorMinutes: number;
  readonly currentMinutes: number;
  readonly gridTop: number;
  readonly gridHeight: number;
  readonly dragged: boolean;
}
