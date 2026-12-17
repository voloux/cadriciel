import type { PresentationState } from "@voloux/ui/core";

import type { ScrollEdgeState } from "./scroll_edge_state.js";

export interface ScrollAreaState extends PresentationState {
  readonly orientation: "vertical" | "horizontal" | "both";
  readonly showEdgeFades: boolean;
  readonly resolvedScrollbar: "native" | "overlay-thin" | "hidden";
  readonly fadeSize: number;
  readonly showVerticalFades: boolean;
  readonly showHorizontalFades: boolean;
  readonly canPullToRefresh: boolean;
  readonly canDragToPan: boolean;
  readonly isRtl: boolean;
  readonly edgeState: ScrollEdgeState;
  readonly isPanning: boolean;
}
