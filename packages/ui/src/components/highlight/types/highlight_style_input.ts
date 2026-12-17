import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

export interface HighlightStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly scheme: "light" | "dark";
  readonly tone: SemanticTone;
  readonly reducedMotion: boolean;
}
