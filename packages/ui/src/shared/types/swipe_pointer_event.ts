export interface SwipePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly timeStamp?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly buttons?: number | undefined;
  readonly currentTarget?: unknown;
}
