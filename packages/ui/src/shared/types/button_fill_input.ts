import type { SurfaceEmphasis, SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

export interface ButtonFillInput {
  readonly tokens: CompiledTokenSet;
  readonly schemeTokens: SchemeTokenSet;
  readonly emphasis: SurfaceEmphasis;
  readonly tone: SemanticTone;
  /** Whether the caller chose the tone, as opposed to getting the component's default. */
  readonly hasExplicitTone: boolean;
  readonly state: SurfaceInteractionState;
}
