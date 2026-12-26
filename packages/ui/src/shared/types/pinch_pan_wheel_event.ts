export interface PinchPanWheelEvent {
  readonly deltaY: number;
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly currentTarget?: unknown;
  readonly preventDefault?: (() => void) | undefined;
}
