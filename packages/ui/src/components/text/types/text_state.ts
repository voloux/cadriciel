import type { PresentationState } from "@voloux/ui/core";

import type { TextProps } from "./text_props.js";

export interface TextState extends PresentationState {
  readonly variant: NonNullable<TextProps["variant"]>;
  readonly tag: NonNullable<TextProps["as"]>;
  readonly canExpand: boolean;
  readonly expanded: boolean;
  readonly effectiveLines?: number | undefined;
  readonly expandLabel: string;
  readonly collapseLabel: string;
  readonly reducedMotion: boolean;
}
