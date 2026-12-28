import { BaseController, WebStyleNormalizer } from "@voloux/ui/core";

import { ScrollViewPrimitiveModel } from "../models/scroll_view_primitive_model.js";

import type { CSSProperties } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { ScrollMetrics } from "../types/scroll_metrics.js";
import type { ScrollViewPrimitiveState } from "../types/scroll_view_primitive_state.js";

export class ScrollViewPrimitiveController extends BaseController<
  ScrollViewPrimitiveState,
  ScrollViewPrimitiveModel
> {
  constructor() {
    super(new ScrollViewPrimitiveModel());
  }

  static resolveScrollbar(
    showScrollIndicator: boolean | undefined,
    scrollbar: "native" | "overlay-thin" | "hidden" | undefined,
    themeScrollbar: "native" | "overlay-thin" | "hidden" | undefined,
  ): "native" | "overlay-thin" | "hidden" | undefined {
    return ScrollViewPrimitiveModel.resolveScrollbar(
      showScrollIndicator,
      scrollbar,
      themeScrollbar,
    );
  }

  static resolveWebContainerStyle(
    horizontal: boolean | undefined,
    resolvedScrollbar: "native" | "overlay-thin" | "hidden" | undefined,
    style: PrimitiveStyle | undefined,
  ): CSSProperties {
    return WebStyleNormalizer.normalize(
      ScrollViewPrimitiveModel.resolveWebContainerStyle(horizontal, resolvedScrollbar, style),
    );
  }

  /** The web style of the box that scrolls, of which React Native makes a `ScrollView`. */
  static resolveNativeLayoutStyle(
    horizontal: boolean | undefined,
    style: PrimitiveStyle | undefined,
    hasContentBox: boolean,
  ): PrimitiveStyle {
    const isHorizontal = horizontal === true;
    return {
      ...style,
      overflow: undefined,
      overflowX: isHorizontal ? "auto" : undefined,
      overflowY: isHorizontal ? undefined : "auto",
      // A box for the content is the only item, and as long as what it contains.
      ...(hasContentBox
        ? { display: "flex", flexDirection: isHorizontal ? "row" : "column", alignItems: undefined }
        : {}),
    };
  }

  static isContainerScrollable(containerStyle: CSSProperties): boolean {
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
    return ScrollViewPrimitiveModel.shouldShowNativeIndicator(scrollbar, showScrollIndicator);
  }

  recordScroll(metrics: ScrollMetrics, onScroll?: (metrics: ScrollMetrics) => void): void {
    this.model.setMetrics(metrics);
    onScroll?.(metrics);
  }

  /** Reports the scrolling of one of two nested scroll views together with that of the other. */
  recordAxisScroll(
    metrics: ScrollMetrics,
    axis: "horizontal" | "vertical",
    onScroll?: (metrics: ScrollMetrics) => void,
  ): void {
    this.recordScroll(
      ScrollViewPrimitiveModel.mergeMetrics(this.model.getState().metrics, metrics, axis),
      onScroll,
    );
  }
}
