import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { SplitPaneProps } from "./split_pane_props.js";

export interface SplitPaneOptions {
  readonly orientation?: SplitPaneProps["orientation"];
  readonly initialRatio?: number | undefined;
  readonly ratio?: number | undefined;
  readonly minRatio?: number | undefined;
  readonly maxRatio?: number | undefined;
  readonly step?: number | undefined;
  readonly collapsible?: boolean | undefined;
  readonly onRatioChange?: ((ratio: number) => void) | undefined;
  readonly resizingEnabled: boolean;
  readonly doubleClickWindowMs: number;
  readonly systemReducedMotion: boolean;
  readonly configReducedMotion: ResolvedVolouxConfig["motion"]["reducedMotion"];
  readonly durationScale: number;
}
