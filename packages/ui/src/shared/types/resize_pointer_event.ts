export interface ResizePointerEvent {
  readonly pointerId?: number | undefined;
  readonly button?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?: unknown;
}
