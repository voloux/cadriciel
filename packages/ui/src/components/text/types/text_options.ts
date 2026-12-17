import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { TextProps } from "./text_props.js";

export interface TextOptions {
  readonly variant?: TextProps["variant"];
  readonly as?: TextProps["as"];
  readonly numberOfLines?: number | undefined;
  readonly expandable?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly expandLabel?: string | undefined;
  readonly collapseLabel?: string | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
