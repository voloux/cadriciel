export interface RangeBarPointerEvent {
  readonly clientX?: number | undefined;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly preventDefault?: (() => void) | undefined;
  readonly stopPropagation: () => void;
}
