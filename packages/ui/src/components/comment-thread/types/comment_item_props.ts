import type { CommentNode } from "./comment_node.js";

export interface CommentItemProps {
  readonly comment: CommentNode;
  readonly depth: number;
  readonly index?: number | undefined;
  readonly collapsedIds: ReadonlySet<string>;
  readonly onToggleCollapse: (commentId: string) => void;
  readonly onReply?: ((parentId: string, body: string) => void) | undefined;
  readonly onToggleResolve?: ((commentId: string, resolved: boolean) => void) | undefined;
  readonly onReact?: ((commentId: string, emoji: string) => void) | undefined;
  readonly testId?: string | undefined;
}
