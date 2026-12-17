export interface DataTablePointerEvent {
  readonly button?: number | undefined;
  readonly buttons?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly stopPropagation?: (() => void) | undefined;
}
