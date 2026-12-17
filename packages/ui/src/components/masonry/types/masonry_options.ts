import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export interface MasonryOptions {
  readonly columns?: number | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
