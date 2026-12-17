export interface ContextMenuPointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}
