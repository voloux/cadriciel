export interface ScrubSession {
  readonly pointerId: number;
  readonly startCoord: number;
  lastCoord: number;
  stepRemainder: number;
  currentValue: number;
  atBoundary: boolean;
  pointerCaptured: boolean;
}
