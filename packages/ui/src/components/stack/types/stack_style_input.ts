import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { StackProps } from "./stack_props.js";

export interface StackStyleInput {
  readonly props: StackProps;
  readonly tokens: CompiledTokenSet;
  readonly writingDirection?: "ltr" | "rtl" | undefined;
  readonly layoutTransitions?: boolean | undefined;
  readonly reducedMotion?: boolean | undefined;
}
