import type { ReactionItem } from "./reaction_item.js";

export interface ReactionPickerSyncOptions {
  readonly reactions: readonly ReactionItem[];
  readonly controlled: boolean;
  readonly selectedIds?: readonly string[] | undefined;
  readonly disabled?: boolean | undefined;
  readonly onToggleReaction?: ((reactionId: string, selected: boolean) => void) | undefined;
  readonly onLongPressReaction?: ((reactionId: string) => void) | undefined;
}
