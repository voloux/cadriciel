import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SegmentState } from "./segment_state.js";

export interface SegmentedStyleSet {
  readonly trackStyle: PrimitiveStyle;
  /** Placed by `useSlidingIndicator` behind the selected segment. */
  readonly indicatorStyle: PrimitiveStyle;
  readonly resolveSegmentStyle: (segment: SegmentState) => PrimitiveStyle;
  readonly resolveSegmentTextStyle: (selected: boolean) => PrimitiveStyle;
}
