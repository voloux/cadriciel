export interface DragSpringResult {
  readonly start: (initialValue?: number) => void;
  readonly move: (value: number, timestampMs?: number) => void;
  readonly release: (targetValue: number, velocityOverride?: number) => void;
  readonly cancel: () => void;
  readonly getValue: () => number;
  readonly getVelocity: () => number;
}
