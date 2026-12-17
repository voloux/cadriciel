export interface SwipeTrackingState {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  axisLock: "none" | "horizontal" | "vertical";
  lastSignedOffset: number;
  lastTimestampMs: number;
  velocityPxPerSec: number;
  crossedThreshold: boolean;
  pointerCaptured: boolean;
}
