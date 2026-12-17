export interface InteractionOptions {
  readonly dragSlopPx?: number | undefined;
  readonly holdDurationMs?: number | undefined;
  readonly selected?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly pointerType?: "fine" | "coarse" | undefined;
}
