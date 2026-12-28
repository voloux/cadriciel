import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { SpinnerVariant } from "./spinner_variant.js";

export interface SpinnerOptions {
  readonly variant: SpinnerVariant;
  readonly size: "sm" | "md" | "lg" | number;
  /** With tokens, the named sizes follow the text size of the theme. */
  readonly tokens?: Pick<CompiledTokenSet, "typography"> | undefined;
}
