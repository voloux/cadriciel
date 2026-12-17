import type { VolouxConfig } from "@voloux/ui/config";

export interface StudioThemeProfile {
  readonly id: string;
  readonly label: string;
  readonly config: VolouxConfig;
}
