import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ScrollAreaStyleInput } from "../types/scroll_area_style_input.js";
import type { ScrollAreaStyles } from "../types/scroll_area_styles.js";

export class ScrollAreaStyleResolver extends BaseStyleResolver<
  ScrollAreaStyleInput,
  ScrollAreaStyles
> {
  static resolve(input: ScrollAreaStyleInput): ScrollAreaStyles {
    const { state, schemeTokens, pullHeaderHeight, pullProgress, style } = input;
    let cursor: PrimitiveStyle["cursor"];
    if (state.canDragToPan) {
      cursor = state.isPanning ? "grabbing" : "grab";
    }

    const baseWrapper: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      ...(cursor !== undefined ? { cursor } : {}),
      ...(state.canDragToPan ? { userSelect: "none" } : {}),
    };

    const wrapperStyle: PrimitiveStyle =
      style !== undefined ? { ...baseWrapper, ...style } : baseWrapper;

    const viewportStyle = ScrollAreaStyleResolver.#resolveViewportStyle(state);

    const pullHeaderStyle: PrimitiveStyle = {
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: pullHeaderHeight,
      overflow: "hidden",
      color: schemeTokens.foregroundMuted,
    };

    const pullIconWrapperStyle: PrimitiveStyle = {
      display: "inline-flex",
      transform: `rotate(${String(Math.round(pullProgress * 180))}deg)`,
    };

    return { wrapperStyle, viewportStyle, pullHeaderStyle, pullIconWrapperStyle };
  }

  static #resolveViewportStyle(state: ScrollAreaStyleInput["state"]): PrimitiveStyle {
    const overflowX =
      state.orientation === "horizontal" || state.orientation === "both" ? "auto" : "hidden";
    const overflowY =
      state.orientation === "vertical" || state.orientation === "both" ? "auto" : "hidden";
    const masks: string[] = [];
    const { edgeState, fadeSize } = state;

    if (state.showVerticalFades && (edgeState.verticalStart || edgeState.verticalEnd)) {
      const topStop = edgeState.verticalStart ? "transparent 0px" : "black 0px";
      const topSolid = edgeState.verticalStart ? `black ${String(fadeSize)}px` : "black 0px";
      const bottomSolid = edgeState.verticalEnd
        ? `black calc(100% - ${String(fadeSize)}px)`
        : "black 100%";
      const bottomStop = edgeState.verticalEnd ? "transparent 100%" : "black 100%";
      masks.push(
        `linear-gradient(to bottom, ${topStop}, ${topSolid}, ${bottomSolid}, ${bottomStop})`,
      );
    }

    if (state.showHorizontalFades && (edgeState.horizontalStart || edgeState.horizontalEnd)) {
      const direction = state.isRtl ? "left" : "right";
      const startStop = edgeState.horizontalStart ? "transparent 0px" : "black 0px";
      const startSolid = edgeState.horizontalStart ? `black ${String(fadeSize)}px` : "black 0px";
      const endSolid = edgeState.horizontalEnd
        ? `black calc(100% - ${String(fadeSize)}px)`
        : "black 100%";
      const endStop = edgeState.horizontalEnd ? "transparent 100%" : "black 100%";
      masks.push(
        `linear-gradient(to ${direction}, ${startStop}, ${startSolid}, ${endSolid}, ${endStop})`,
      );
    }

    if (masks.length === 0) {
      return { width: "100%", height: "100%", overflowX, overflowY };
    }

    const maskImage = masks.join(", ");
    return {
      width: "100%",
      height: "100%",
      overflowX,
      overflowY,
      maskImage,
      WebkitMaskImage: maskImage,
      maskComposite: masks.length > 1 ? "intersect" : undefined,
      WebkitMaskComposite: masks.length > 1 ? "source-in" : undefined,
    };
  }

  resolve(input: ScrollAreaStyleInput): ScrollAreaStyles {
    return ScrollAreaStyleResolver.resolve(input);
  }
}
