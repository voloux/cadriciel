import type { SurfaceInteractionState } from "@voloux/ui/surface";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { SurfaceProps } from "./surface_props.js";

export interface SurfaceOptions {
  readonly padding?: number | string | undefined;
  readonly radius?: SurfaceProps["radius"];
  readonly state?: SurfaceInteractionState | undefined;
  readonly disabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly selected?: boolean | undefined;
  readonly tokens: CompiledTokenSet;
  readonly concentricRadius: number | null;
}
