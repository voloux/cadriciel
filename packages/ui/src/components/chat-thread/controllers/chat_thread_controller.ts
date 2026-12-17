import { PresentationController } from "@voloux/ui/core";

import { ChatThreadModel } from "../models/chat_thread_model.js";

import type { ChatThreadOptions } from "../types/chat_thread_options.js";
import type { ChatThreadState } from "../types/chat_thread_state.js";

export class ChatThreadController extends PresentationController<ChatThreadState, ChatThreadModel> {
  constructor(modelOrOptions?: ChatThreadModel | ChatThreadOptions) {
    super(
      modelOrOptions instanceof ChatThreadModel
        ? modelOrOptions
        : new ChatThreadModel(modelOrOptions),
    );
  }

  syncOptions(options: ChatThreadOptions): void {
    this.model.syncOptions(options);
  }

  setHoveredMessageId(messageId: string | null): void {
    this.model.setHoveredMessageId(messageId);
  }

  clearHoveredMessageIdIf(messageId: string): void {
    this.model.clearHoveredMessageIdIf(messageId);
  }

  setFocusedReplyId(messageId: string | null): void {
    this.model.setFocusedReplyId(messageId);
  }

  clearFocusedReplyIdIf(messageId: string): void {
    this.model.clearFocusedReplyIdIf(messageId);
  }
}
