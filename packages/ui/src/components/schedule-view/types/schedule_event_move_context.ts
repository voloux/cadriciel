import type { HapticEvent } from "@voloux/ui/motion";

export interface ScheduleEventMoveContext {
  readonly pxPerMinute: number;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly durationMinutes: number;
  readonly snapInterval: number;
  readonly isWeekView: boolean;
  readonly dayCount: number;
  readonly isRtl: boolean;
  /** How close to the first or last day in sight a week begins to scroll, in pixels. */
  readonly autoScrollEdgePx: number;
  readonly onMovingChange: (isMoving: boolean) => void;
  readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
}
