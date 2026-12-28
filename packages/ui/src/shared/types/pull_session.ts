export interface PullSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  axisLock: "none" | "horizontal" | "vertical";
  distance: number;
  crossedThreshold: boolean;
}
