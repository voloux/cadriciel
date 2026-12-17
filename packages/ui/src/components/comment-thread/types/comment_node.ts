import type { CommentReaction } from "./comment_reaction.js";

export interface CommentNode {
  readonly id: string;
  readonly author: string;
  readonly body: string;
  readonly timestamp: string;
  readonly replies?: readonly CommentNode[] | undefined;
  readonly resolved?: boolean | undefined;
  readonly reactions?: readonly CommentReaction[] | undefined;
}
