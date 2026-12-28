import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { SwitchSize } from "./switch_size.js";

export interface SwitchMetricsInput {
  readonly tokens: CompiledTokenSet;
  readonly size: SwitchSize;
  /** Border width of the track. Follows the configured border by default. */
  readonly borderInset?: number | undefined;
}
