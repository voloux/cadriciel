import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SurfaceEmphasis, SurfaceInteractionState } from "@voloux/ui/surface";
import type { SchemeTokenSet } from "@voloux/ui/tokens";

export interface InputSurfaceStyleInput {
  readonly config: ResolvedVolouxConfig;
  readonly schemeTokens: SchemeTokenSet;
  readonly emphasis: SurfaceEmphasis;
  readonly state: SurfaceInteractionState;
  readonly invalid: boolean;
  readonly borderless: boolean;
  readonly fill?: "recessed" | "surface" | undefined;
}
