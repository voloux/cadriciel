import { BaseModel } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { ScrollMetrics } from "../types/scroll_metrics.js";
import type { ScrollViewPrimitiveState } from "../types/scroll_view_primitive_state.js";

export class ScrollViewPrimitiveModel extends BaseModel<ScrollViewPrimitiveState> {
  constructor() {
    super({ metrics: null });
  }

  static resolveScrollbar(
    showScrollIndicator: boolean | undefined,
    scrollbar: "native" | "overlay-thin" | "hidden" | undefined,
    themeScrollbar: "native" | "overlay-thin" | "hidden" | undefined,
  ): "native" | "overlay-thin" | "hidden" | undefined {
    return showScrollIndicator === false ? "hidden" : (scrollbar ?? themeScrollbar);
  }

  static resolveWebContainerStyle(
    horizontal: boolean | undefined,
    resolvedScrollbar: "native" | "overlay-thin" | "hidden" | undefined,
    style: PrimitiveStyle | undefined,
  ): PrimitiveStyle {
    let scrollbarWidth: PrimitiveStyle["scrollbarWidth"];
    if (resolvedScrollbar === "hidden") {
      scrollbarWidth = "none";
    } else if (resolvedScrollbar === "overlay-thin") {
      scrollbarWidth = "thin";
    }

    const base: PrimitiveStyle = {
      overflowX: horizontal === true ? "auto" : "hidden",
      overflowY: horizontal === true ? "hidden" : "auto",
      scrollbarWidth,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  static isContainerScrollable(containerStyle: PrimitiveStyle): boolean {
    return (
      containerStyle.overflowX === "auto" ||
      containerStyle.overflowX === "scroll" ||
      containerStyle.overflowY === "auto" ||
      containerStyle.overflowY === "scroll" ||
      containerStyle.overflow === "auto" ||
      containerStyle.overflow === "scroll"
    );
  }

  static shouldShowNativeIndicator(
    scrollbar: "native" | "overlay-thin" | "hidden" | undefined,
    showScrollIndicator: boolean | undefined,
  ): boolean {
    return scrollbar === "hidden" ? false : (showScrollIndicator ?? true);
  }

  /** Of two nested scroll views each only knows its own way. The other one keeps its last values. */
  static mergeMetrics(
    known: ScrollMetrics | null,
    metrics: ScrollMetrics,
    axis: "horizontal" | "vertical",
  ): ScrollMetrics {
    if (known === null) {
      return metrics;
    }
    const { offsetX, contentWidth, viewportWidth } = axis === "horizontal" ? metrics : known;
    const { offsetY, contentHeight, viewportHeight } = axis === "vertical" ? metrics : known;
    return { offsetX, offsetY, contentWidth, contentHeight, viewportWidth, viewportHeight };
  }

  setMetrics(metrics: ScrollMetrics): void {
    this.syncStateSilent((prev) => (prev.metrics === metrics ? prev : { metrics }));
  }
}
