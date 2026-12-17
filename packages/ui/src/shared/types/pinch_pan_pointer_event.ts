export interface PinchPanPointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly timeStamp?: number | undefined;
  readonly currentTarget?: unknown;
}
