export interface ScrubPointerEvent {
  readonly pointerId?: number | undefined;
  readonly button?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly shiftKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly currentTarget?: unknown;
}
