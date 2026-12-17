import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { GridProps } from "./grid_props.js";

export interface GridStyleInput {
  readonly props: GridProps;
  readonly tokens: CompiledTokenSet;
  readonly layoutTransitions: boolean;
  readonly reducedMotion: boolean;
}
