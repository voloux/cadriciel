export interface ClockPort {
  readonly nowMs: () => number;
  readonly nowIso: () => string;
}
