import type { SemanticTone } from "@voloux/ui/tokens";

import type { SurfaceEmphasis } from "./surface_emphasis.js";
import type { SurfaceTier } from "./surface_tier.js";

export interface SurfaceContentInput {
  readonly tier?: SurfaceTier | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  /** A selected surface is tinted more strongly than a resting one. */
  readonly selected?: boolean | undefined;
  /** Configured color painted instead of the tier's own fill, such as `defaults.tokens.cardBg`. */
  readonly fill?: string | undefined;
  /** Opaque color behind the surface, which shows through a translucent fill. The page by default. */
  readonly backdrop?: string | undefined;
}
