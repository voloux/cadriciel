export interface ScrollPanPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly button?: number | undefined;
  readonly buttons?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?: unknown;
}
