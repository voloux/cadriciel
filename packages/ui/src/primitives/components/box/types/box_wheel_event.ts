export interface BoxWheelEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly currentTarget?: unknown;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
