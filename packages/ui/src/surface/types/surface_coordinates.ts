import type { SemanticTone } from "@voloux/ui/tokens";

import type { SurfaceEmphasis } from "./surface_emphasis.js";
import type { SurfaceInteractionState } from "./surface_interaction_state.js";
import type { SurfaceTier } from "./surface_tier.js";

export interface SurfaceCoordinates {
  readonly tier: SurfaceTier;
  readonly emphasis: SurfaceEmphasis;
  readonly tone: SemanticTone;
  readonly state: SurfaceInteractionState;
  readonly focused?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly selected?: boolean | undefined;
  /** `false` for one part of a larger surface that casts the shadow for all of its parts. */
  readonly elevated?: boolean | undefined;
  readonly scheme: "light" | "dark";
  readonly reducedTransparency?: boolean | undefined;
  readonly pointerAngle?: number | undefined;
  readonly radius?: number | undefined;
  readonly padding?: number | undefined;
  readonly parentRadius?: number | undefined;
}
