import { BaseModel } from "@voloux/ui/core";

import type { CommentItemState } from "../types/comment_item_state.js";

export class CommentItemModel extends BaseModel<CommentItemState> {
  static readonly MAX_INDENT_DEPTH = 5;

  constructor() {
    super({ replyOpen: false, replyDraft: "" });
  }

  toggleReplyOpen(): boolean {
    const nextOpen = !this.getState().replyOpen;
    this.setState({ ...this.getState(), replyOpen: nextOpen });
    return nextOpen;
  }

  setReplyDraft(replyDraft: string): void {
    const current = this.getState();
    if (current.replyDraft === replyDraft) {
      return;
    }
    this.setState({ ...current, replyDraft });
  }

  canSubmitReply(): boolean {
    return this.getState().replyDraft.trim().length > 0;
  }

  consumeReplyDraft(): string | null {
    const trimmed = this.getState().replyDraft.trim();
    if (trimmed.length === 0) {
      return null;
    }
    this.setState({ replyOpen: false, replyDraft: "" });
    return trimmed;
  }

  shouldIndent(depth: number): boolean {
    const clampedDepth = Math.min(depth, CommentItemModel.MAX_INDENT_DEPTH);
    return depth > 0 && depth <= clampedDepth;
  }
}
