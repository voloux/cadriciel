import type { ResolvedVolouxConfig } from "@voloux/ui/config";

import type { ScrollAreaProps } from "./scroll_area_props.js";

export interface ScrollAreaOptions {
  readonly orientation?: ScrollAreaProps["orientation"];
  readonly showEdgeFades?: boolean | undefined;
  readonly scrollbar?: ScrollAreaProps["scrollbar"];
  readonly fadeSize?: number | undefined;
  readonly hasOnRefresh: boolean;
  readonly dragToPan?: boolean | undefined;
  readonly defaultFadeSize: number;
  readonly configDirection: ResolvedVolouxConfig["layout"]["direction"];
  readonly configScrollbar: ResolvedVolouxConfig["layout"]["scrollbar"];
  readonly gesturesEnabled: boolean;
  readonly onScrollOffsetChange?: ScrollAreaProps["onScrollOffsetChange"];
}
