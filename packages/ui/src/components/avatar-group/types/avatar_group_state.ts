import type { PresentationState } from "@voloux/ui/core";

import type { AvatarShape, AvatarSize } from "../../avatar/index.js";

export interface AvatarGroupState extends PresentationState {
  readonly popoverOpen: boolean;
  readonly hoveredIndex: number | null;
  readonly safeMax: number;
  readonly visibleCount: number;
  readonly overflowCount: number;
  readonly size: AvatarSize;
  readonly resolvedShape: AvatarShape;
  readonly reducedMotion: boolean;
  readonly inlineSign: number;
}
