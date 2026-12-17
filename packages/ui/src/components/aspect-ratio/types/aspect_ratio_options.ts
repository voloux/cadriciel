import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { AspectRatioProps } from "./aspect_ratio_props.js";

export interface AspectRatioOptions {
  readonly ratio?: number | undefined;
  readonly radius?: AspectRatioProps["radius"];
  readonly radii: CompiledTokenSet["radii"];
  readonly concentricRadius: number | null;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
