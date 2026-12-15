import type { CommentNode } from "../types/comment-node.js";

export function countNestedReplies(replies: readonly CommentNode[] | undefined): number {
  if (replies === undefined || replies.length === 0) {
    return 0;
  }
  let total = 0;
  for (const reply of replies) {
    total += 1 + countNestedReplies(reply.replies);
  }
  return total;
}
