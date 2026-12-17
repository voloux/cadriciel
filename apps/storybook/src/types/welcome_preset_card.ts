import type { VolouxConfig } from "@voloux/ui/config";

export interface WelcomePresetCard {
  readonly id: string;
  readonly label: string;
  readonly category: "foundation" | "preset";
  readonly tagline: string;
  readonly config: VolouxConfig;
}
