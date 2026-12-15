import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ReactionItem } from "./reaction-item.js";

export interface ReactionPickerProps {
  readonly reactions: readonly ReactionItem[];
  readonly selectedIds?: readonly string[] | undefined;
  readonly defaultSelectedIds?: readonly string[] | undefined;
  readonly onToggleReaction?: ((reactionId: string, selected: boolean) => void) | undefined;
  readonly onLongPressReaction?: ((reactionId: string) => void) | undefined;
  readonly expandable?: boolean | undefined;
  readonly maxQuickCount?: number | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
