import type { PresentationState } from "@voloux/ui/core";

export interface HeadingState extends PresentationState {
  readonly level: 1 | 2 | 3 | 4 | 5 | 6;
  readonly tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  readonly resolvedId?: string | undefined;
  readonly hasAnchor: boolean;
  readonly targetHref?: string | undefined;
  readonly copyLabel: string;
  readonly copiedLabel: string;
  readonly headingHovered: boolean;
  readonly anchorFocused: boolean;
  readonly reducedMotion: boolean;
}
