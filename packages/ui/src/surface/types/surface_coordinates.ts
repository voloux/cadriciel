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
  /**
   * Opaque color behind the surface. The gap of the focus ring shows it, and the highlight of a
   * plain (`ghost`) part stands out from it.
   */
  readonly backdrop?: string | undefined;
  /**
   * Marks a small part such as a button. Its neutral or brand soft fill moves away from `backdrop`
   * when it would disappear there, unless a border or a shadow already draws the part's shape.
   */
  readonly distinct?: boolean | undefined;
  /** Hides content that scrolls behind the surface. Glass blurs it instead. */
  readonly opaque?: boolean | undefined;
  readonly scheme: "light" | "dark";
  readonly reducedTransparency?: boolean | undefined;
  readonly pointerAngle?: number | undefined;
  readonly radius?: number | undefined;
  readonly padding?: number | undefined;
  readonly parentRadius?: number | undefined;
}
