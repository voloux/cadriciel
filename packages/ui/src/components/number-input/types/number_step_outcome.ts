export interface NumberStepOutcome {
  readonly kind: "noop" | "clamped-limit" | "hit-limit" | "stepped";
  readonly direction: 1 | -1;
}
