import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { AvatarPresence } from "./avatar_presence.js";
import type { AvatarShape } from "./avatar_shape.js";
import type { AvatarSize } from "./avatar_size.js";

export interface AvatarProps {
  readonly src?: string | undefined;
  readonly alt?: string | undefined;
  readonly name?: string | undefined;
  readonly size?: AvatarSize | undefined;
  readonly shape?: AvatarShape | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly presence?: AvatarPresence | undefined;
  readonly pulse?: boolean | undefined;
  readonly storyRing?: boolean | undefined;
  readonly decorative?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
