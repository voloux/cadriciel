import type { ResolvedVolouxConfig } from "@voloux/ui/config";

export interface ContainerOptions {
  readonly safeArea?: boolean | undefined;
  readonly configSafeArea: ResolvedVolouxConfig["layout"]["safeArea"];
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
