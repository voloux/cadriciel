import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { MapSurfaceState } from "./map_surface_state.js";

export interface MapSurfaceStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly config: ResolvedVolouxConfig;
  readonly scheme: "light" | "dark";
  readonly state: Readonly<MapSurfaceState>;
  readonly explicitWidth?: number | undefined;
  readonly isPanning: boolean;
  readonly style?: PrimitiveStyle | undefined;
}
