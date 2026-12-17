import type { ClockPort } from "../../domain/index.js";

export interface SerializeTraceOptions {
  readonly nowMonotonicMs?: number | undefined;
  readonly clock?: ClockPort | undefined;
  readonly emitExpiredAsZero?: boolean | undefined;
}
