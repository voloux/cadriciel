import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { TextFieldSize } from "./text_field_size.js";

export interface TextFieldMetricsInput {
  readonly tokens: CompiledTokenSet;
  readonly size: TextFieldSize;
  readonly baseSize?: number | undefined;
  readonly shape?: "rounded" | "pill" | "sharp" | undefined;
  readonly explicitShape?: boolean | undefined;
}
