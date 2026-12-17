export interface SplitPanePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button?: number | undefined;
  readonly pointerId?: number | undefined;
  readonly currentTarget?: unknown;
  readonly preventDefault: () => void;
}
