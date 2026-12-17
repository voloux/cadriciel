import type { PresentationState } from "@voloux/ui/core";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { AvatarPresence } from "./avatar_presence.js";
import type { AvatarShape } from "./avatar_shape.js";
import type { AvatarSize } from "./avatar_size.js";

export interface AvatarState extends PresentationState {
  readonly src?: string | undefined;
  readonly failedSrc: string | null;
  readonly loadedSrc: string | null;
  readonly hovered: boolean;
  readonly showImage: boolean;
  readonly isImageLoaded: boolean;
  readonly hasName: boolean;
  readonly initials: string;
  readonly resolvedTone: SemanticTone;
  readonly resolvedShape: AvatarShape;
  readonly size: AvatarSize;
  readonly presence?: AvatarPresence | undefined;
  readonly pulse: boolean;
  readonly storyRing: boolean;
  readonly decorative: boolean;
  readonly resolvedLabel: string;
  readonly reducedMotion: boolean;
}
