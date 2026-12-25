export interface PullPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly buttons?: number | undefined;
  readonly clientX?: number | undefined;
  readonly clientY: number;
}
