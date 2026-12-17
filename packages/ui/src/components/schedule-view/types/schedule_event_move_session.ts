export interface ScheduleEventMoveSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly initialStartMinutes: number;
  readonly initialDayIndex: number;
  readonly colWidth: number;
  moved: boolean;
  lastStartMinutes: number;
  lastDayIndex: number;
}
