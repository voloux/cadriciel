import type { ScrollEdgeState } from "../types/scroll-edge-state.js";

interface ScrollMetricsInput {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly contentWidth: number;
  readonly contentHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export function computeScrollEdgeState(
  metrics: ScrollMetricsInput,
  orientation: "vertical" | "horizontal" | "both",
): ScrollEdgeState {
  const allowVertical = orientation === "vertical" || orientation === "both";
  const allowHorizontal = orientation === "horizontal" || orientation === "both";

  const maxY = Math.max(0, metrics.contentHeight - metrics.viewportHeight);
  const maxX = Math.max(0, metrics.contentWidth - metrics.viewportWidth);

  return {
    verticalStart: allowVertical && metrics.offsetY > 1,
    verticalEnd: allowVertical && maxY > 1 && metrics.offsetY < maxY - 1,
    horizontalStart: allowHorizontal && metrics.offsetX > 1,
    horizontalEnd: allowHorizontal && maxX > 1 && metrics.offsetX < maxX - 1,
  };
}
