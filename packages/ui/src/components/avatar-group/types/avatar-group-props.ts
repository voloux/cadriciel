import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AvatarShape } from "../../avatar/types/avatar-shape.js";
import type { AvatarSize } from "../../avatar/types/avatar-size.js";
import type { AvatarGroupItem } from "./avatar-group-item.js";

export interface AvatarGroupProps {
  readonly items: readonly AvatarGroupItem[];
  readonly max?: number | undefined;
  readonly size?: AvatarSize | undefined;
  readonly shape?: AvatarShape | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
