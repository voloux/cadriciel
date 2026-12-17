export interface BoxWheelEvent {
  readonly deltaX: number;
  readonly deltaY: number;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
