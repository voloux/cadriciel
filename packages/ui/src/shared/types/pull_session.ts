export interface PullSession {
  readonly pointerId: number;
  readonly startY: number;
  distance: number;
  crossedThreshold: boolean;
}
