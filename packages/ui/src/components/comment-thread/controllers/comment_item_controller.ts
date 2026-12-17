import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { CommentItemModel } from "../models/comment_item_model.js";

import type { CommentItemState } from "../types/comment_item_state.js";

export class CommentItemController extends BaseController<CommentItemState, CommentItemModel> {
  static create(): CommentItemController {
    return new CommentItemController(new CommentItemModel());
  }

  toggleReplyOpen(): boolean {
    return this.model.toggleReplyOpen();
  }

  setReplyDraft(replyDraft: string): void {
    this.model.setReplyDraft(replyDraft);
  }

  canSubmitReply(): boolean {
    return this.model.canSubmitReply();
  }

  shouldIndent(depth: number): boolean {
    return this.model.shouldIndent(depth);
  }

  focusReplyInputIfOpen(replyInputNode: unknown): void {
    if (this.getState().replyOpen) {
      DomInteractionController.focusDomElement(replyInputNode);
    }
  }

  submitReply(
    commentId: string,
    onReply: ((parentId: string, body: string) => void) | undefined,
    replyToggleNode: unknown,
  ): boolean {
    const trimmed = this.model.consumeReplyDraft();
    if (trimmed === null) {
      return false;
    }
    onReply?.(commentId, trimmed);
    // The composer (and the focused input or Post button) unmounts; hand focus back to the
    // toggle instead of dropping it to the document body.
    DomInteractionController.focusDomElement(replyToggleNode);
    return true;
  }
}
