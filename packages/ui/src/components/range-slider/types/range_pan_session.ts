export interface RangePanSession {
  readonly pointerId: number;
  readonly startClientX: number;
  readonly startLow: number;
  readonly startHigh: number;
  readonly trackWidth: number;
  lastLow: number;
  lastHigh: number;
  atBoundary: boolean;
}
