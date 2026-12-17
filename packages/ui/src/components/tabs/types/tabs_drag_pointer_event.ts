export interface TabsDragPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
}
