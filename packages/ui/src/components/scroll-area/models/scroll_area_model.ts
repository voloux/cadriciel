import { PresentationModel } from "@voloux/ui/core";

import type { ScrollAreaOptions } from "../types/scroll_area_options.js";
import type { ScrollAreaState } from "../types/scroll_area_state.js";
import type { ScrollEdgeState } from "../types/scroll_edge_state.js";

export class ScrollAreaModel extends PresentationModel<ScrollAreaState> {
  static readonly INITIAL_EDGE_STATE: ScrollEdgeState = {
    verticalStart: false,
    verticalEnd: false,
    horizontalStart: false,
    horizontalEnd: false,
  };

  constructor(options?: ScrollAreaOptions) {
    super(
      ScrollAreaModel.#deriveState(
        options ?? {
          hasOnRefresh: false,
          defaultFadeSize: 24,
          configDirection: "auto",
          configScrollbar: "overlay-thin",
          gesturesEnabled: true,
        },
        ScrollAreaModel.INITIAL_EDGE_STATE,
        false,
      ),
    );
  }

  static isSameEdgeState(a: ScrollEdgeState, b: ScrollEdgeState): boolean {
    return (
      a.verticalStart === b.verticalStart &&
      a.verticalEnd === b.verticalEnd &&
      a.horizontalStart === b.horizontalStart &&
      a.horizontalEnd === b.horizontalEnd
    );
  }

  static #deriveState(
    options: ScrollAreaOptions,
    edgeState: ScrollEdgeState,
    isPanning: boolean,
  ): ScrollAreaState {
    const orientation = options.orientation ?? "vertical";
    const showEdgeFades = options.showEdgeFades !== false;
    const resolvedScrollbar = options.scrollbar ?? options.configScrollbar;
    const fadeSize = options.fadeSize ?? options.defaultFadeSize;
    const showVerticalFades =
      showEdgeFades && (orientation === "vertical" || orientation === "both");
    const showHorizontalFades =
      showEdgeFades && (orientation === "horizontal" || orientation === "both");
    const canPullToRefresh =
      options.hasOnRefresh && (orientation === "vertical" || orientation === "both");
    const canDragToPan = options.dragToPan === true && options.gesturesEnabled;
    const isRtl = options.configDirection === "rtl";

    return {
      ready: true,
      orientation,
      showEdgeFades,
      resolvedScrollbar,
      fadeSize,
      showVerticalFades,
      showHorizontalFades,
      canPullToRefresh,
      canDragToPan,
      isRtl,
      edgeState,
      isPanning,
    };
  }

  syncOptions(options: ScrollAreaOptions): void {
    this.syncStateSilent((prev) => {
      const next = ScrollAreaModel.#deriveState(options, prev.edgeState, prev.isPanning);
      if (
        prev.ready === next.ready &&
        prev.orientation === next.orientation &&
        prev.showEdgeFades === next.showEdgeFades &&
        prev.resolvedScrollbar === next.resolvedScrollbar &&
        prev.fadeSize === next.fadeSize &&
        prev.showVerticalFades === next.showVerticalFades &&
        prev.showHorizontalFades === next.showHorizontalFades &&
        prev.canPullToRefresh === next.canPullToRefresh &&
        prev.canDragToPan === next.canDragToPan &&
        prev.isRtl === next.isRtl
      ) {
        return prev;
      }
      return next;
    });
  }

  updateEdgeState(nextEdgeState: ScrollEdgeState): void {
    this.updateState((prev) => {
      if (ScrollAreaModel.isSameEdgeState(prev.edgeState, nextEdgeState)) {
        return prev;
      }
      return { ...prev, edgeState: nextEdgeState };
    });
  }

  setIsPanning(isPanning: boolean): void {
    this.updateState((prev) => {
      if (prev.isPanning === isPanning) {
        return prev;
      }
      return { ...prev, isPanning };
    });
  }
}
