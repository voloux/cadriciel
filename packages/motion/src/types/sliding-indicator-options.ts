import type { RefObject } from "react";

export interface SlidingIndicatorOptions {
  readonly containerRef: RefObject<unknown>;
  readonly activeElement: unknown;
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly reducedMotion?: boolean | undefined;
}
