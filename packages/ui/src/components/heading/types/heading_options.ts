import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { HeadingProps } from "./heading_props.js";

export interface HeadingOptions {
  readonly level?: HeadingProps["level"];
  readonly id?: string | undefined;
  readonly anchorId?: string | undefined;
  readonly anchorHref?: string | undefined;
  readonly copyAnchorLabel?: string | undefined;
  readonly copiedAnchorLabel?: string | undefined;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
