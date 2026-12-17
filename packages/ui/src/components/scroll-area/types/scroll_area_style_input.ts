import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

import type { ScrollAreaState } from "./scroll_area_state.js";

export interface ScrollAreaStyleInput {
  readonly state: ScrollAreaState;
  readonly schemeTokens: SchemeTokenSet;
  readonly pullHeaderHeight: number;
  readonly pullProgress: number;
  readonly style?: PrimitiveStyle | undefined;
}
