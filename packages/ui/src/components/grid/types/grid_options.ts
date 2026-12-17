import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export interface GridOptions {
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
