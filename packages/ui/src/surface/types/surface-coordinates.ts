import type { SemanticTone } from "@voloux/ui/tokens";

import type { SurfaceEmphasis } from "./surface-emphasis.js";
import type { SurfaceInteractionState } from "./surface-interaction-state.js";
import type { SurfaceTier } from "./surface-tier.js";

export interface SurfaceCoordinates {
  readonly tier: SurfaceTier;
  readonly emphasis: SurfaceEmphasis;
  readonly tone: SemanticTone;
  readonly state: SurfaceInteractionState;
  readonly focused?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly selected?: boolean | undefined;
  readonly scheme: "light" | "dark";
  readonly reducedTransparency?: boolean | undefined;
  readonly pointerAngle?: number | undefined;
  readonly radius?: number | undefined;
  readonly padding?: number | undefined;
  readonly parentRadius?: number | undefined;
}
