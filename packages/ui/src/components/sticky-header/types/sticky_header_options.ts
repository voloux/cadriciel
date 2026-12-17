import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SurfaceEmphasis, SurfaceTier } from "@voloux/ui/surface";

export interface StickyHeaderOptions {
  readonly scrolled?: boolean | undefined;
  readonly scrollOffset?: number | undefined;
  readonly threshold?: number | undefined;
  readonly hideOnScroll?: boolean | undefined;
  readonly safeArea?: boolean | undefined;
  readonly pinnedEmphasis?: SurfaceEmphasis | undefined;
  readonly pinnedTier?: SurfaceTier | undefined;
  readonly padding?: number | string | undefined;
  readonly spacing: Record<string, number>;
  readonly configMaterial: ResolvedVolouxConfig["surface"]["material"];
  readonly configSafeArea: ResolvedVolouxConfig["layout"]["safeArea"];
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
