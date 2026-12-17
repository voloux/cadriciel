export interface ResizeSession {
  readonly pointerId: number;
  readonly startCoord: number;
  readonly startSize: number;
  lastSize: number;
  lastSnapTarget: number | null;
  atBoundary: boolean;
}
