export interface LongPressPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly clientX: number;
  readonly clientY: number;
}
