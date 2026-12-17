export interface PinchPanWheelEvent {
  readonly deltaY: number;
  readonly preventDefault?: (() => void) | undefined;
}
