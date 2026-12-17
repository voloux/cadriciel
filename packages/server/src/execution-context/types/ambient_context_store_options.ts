import type { ClockPort } from "../../domain/index.js";

export interface AmbientContextStoreOptions {
  readonly maxRecentWritesEntries?: number | undefined;
  readonly strictContextRequiredOnWith?: boolean | undefined;
  readonly clock?: ClockPort | undefined;
}
