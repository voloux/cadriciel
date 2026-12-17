import type { ScrollMetrics } from "./scroll_metrics.js";

export interface ScrollViewPrimitiveState {
  readonly metrics: ScrollMetrics | null;
}
