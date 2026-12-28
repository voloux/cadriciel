import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CommentNode } from "./comment_node.js";

export interface CommentThreadProps {
  readonly comments: readonly CommentNode[];
  readonly defaultCollapsedIds?: readonly string[] | undefined;
  /** Shown in place of the list while there are no comments. */
  readonly emptyText?: string | undefined;
  readonly onReply?: ((parentId: string, body: string) => void) | undefined;
  readonly onToggleResolve?: ((commentId: string, resolved: boolean) => void) | undefined;
  readonly onReact?: ((commentId: string, emoji: string) => void) | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
