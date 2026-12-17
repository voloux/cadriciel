import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { DividerProps } from "./divider_props.js";

export interface DividerOptions {
  readonly orientation?: DividerProps["orientation"];
  readonly variant?: DividerProps["variant"];
  readonly hasLabel: boolean;
  readonly labelText?: string | undefined;
  readonly animated?: boolean | undefined;
  readonly decorative?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
