import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

export interface SegmentedStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly schemeTokens: SchemeTokenSet;
  readonly reducedMotion: boolean;
}
