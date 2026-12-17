import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ButtonSize } from "./button_size.js";

export interface ButtonMetricsInput {
  readonly tokens: CompiledTokenSet;
  readonly size: ButtonSize;
  readonly baseSize?: number | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
}
