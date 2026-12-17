import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { SwitchSize } from "./switch_size.js";

export interface SwitchMetricsInput {
  readonly tokens: CompiledTokenSet;
  readonly size: SwitchSize;
  readonly borderInset?: number | undefined;
}
