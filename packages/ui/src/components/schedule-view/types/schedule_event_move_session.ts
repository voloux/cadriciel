export interface ScheduleEventMoveSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly initialStartMinutes: number;
  readonly initialDayIndex: number;
  /** How far apart the same place on two neighboring days is, in pixels. */
  readonly dayStep: number;
  moved: boolean;
  lastStartMinutes: number;
  lastDayIndex: number;
}
