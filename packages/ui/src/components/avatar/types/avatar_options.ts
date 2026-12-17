import type { SemanticTone } from "@voloux/ui/tokens";

import type { AvatarPresence } from "./avatar_presence.js";
import type { AvatarShape } from "./avatar_shape.js";
import type { AvatarSize } from "./avatar_size.js";

export interface AvatarOptions {
  readonly src?: string | undefined;
  readonly alt?: string | undefined;
  readonly name: string;
  readonly size: AvatarSize;
  readonly shape: AvatarShape;
  readonly tone?: SemanticTone | undefined;
  readonly presence?: AvatarPresence | undefined;
  readonly pulse: boolean;
  readonly storyRing: boolean;
  readonly decorative: boolean;
  readonly ariaLabel?: string | undefined;
  readonly reducedMotion: boolean;
}
