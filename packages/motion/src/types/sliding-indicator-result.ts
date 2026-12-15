import type { CSSProperties } from "react";

export interface SlidingIndicatorResult {
  readonly ready: boolean;
  readonly rect: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  } | null;
  readonly indicatorStyle: CSSProperties;
  readonly measure: () => void;
}
