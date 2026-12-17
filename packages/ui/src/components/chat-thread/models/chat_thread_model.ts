import { PresentationModel } from "@voloux/ui/core";

import type { ChatThreadOptions } from "../types/chat_thread_options.js";
import type { ChatThreadState } from "../types/chat_thread_state.js";

export class ChatThreadModel extends PresentationModel<ChatThreadState> {
  constructor(options?: ChatThreadOptions) {
    const resolved: ChatThreadOptions = options ?? {
      messageCount: 0,
      unreadCount: 0,
      reducedMotion: false,
    };
    const typingText = ChatThreadModel.#formatTypingText(resolved.typingUsers);
    super({
      ready: true,
      initialMessageCount: resolved.messageCount,
      hoveredMessageId: null,
      focusedReplyId: null,
      typingText,
      lastTypingText: typingText,
      unreadCount: resolved.unreadCount,
      lastUnreadCount: resolved.unreadCount,
      reducedMotion: resolved.reducedMotion,
    });
  }

  static #formatTypingText(typingUsers: readonly string[] | undefined): string {
    const users = typingUsers ?? [];
    if (users.length === 0) {
      return "";
    }
    if (users.length === 1) {
      return `${users[0] ?? ""} is typing`;
    }
    if (users.length === 2) {
      return `${users[0] ?? ""} and ${users[1] ?? ""} are typing`;
    }
    return `${users[0] ?? ""} and ${String(users.length - 1)} others are typing`;
  }

  syncOptions(options: ChatThreadOptions): void {
    const typingText = ChatThreadModel.#formatTypingText(options.typingUsers);
    this.syncStateSilent((prev) => {
      const nextInitialCount =
        options.messageCount < prev.initialMessageCount
          ? options.messageCount
          : prev.initialMessageCount;
      const nextLastTypingText = typingText.length > 0 ? typingText : prev.lastTypingText;
      const nextLastUnreadCount =
        options.unreadCount > 0 ? options.unreadCount : prev.lastUnreadCount;

      if (
        prev.initialMessageCount === nextInitialCount &&
        prev.typingText === typingText &&
        prev.lastTypingText === nextLastTypingText &&
        prev.unreadCount === options.unreadCount &&
        prev.lastUnreadCount === nextLastUnreadCount &&
        prev.reducedMotion === options.reducedMotion
      ) {
        return prev;
      }

      return {
        ...prev,
        initialMessageCount: nextInitialCount,
        typingText,
        lastTypingText: nextLastTypingText,
        unreadCount: options.unreadCount,
        lastUnreadCount: nextLastUnreadCount,
        reducedMotion: options.reducedMotion,
      };
    });
  }

  setHoveredMessageId(hoveredMessageId: string | null): void {
    this.updateState((prev) =>
      prev.hoveredMessageId === hoveredMessageId ? prev : { ...prev, hoveredMessageId },
    );
  }

  clearHoveredMessageIdIf(messageId: string): void {
    this.updateState((prev) =>
      prev.hoveredMessageId === messageId ? { ...prev, hoveredMessageId: null } : prev,
    );
  }

  setFocusedReplyId(focusedReplyId: string | null): void {
    this.updateState((prev) =>
      prev.focusedReplyId === focusedReplyId ? prev : { ...prev, focusedReplyId },
    );
  }

  clearFocusedReplyIdIf(messageId: string): void {
    this.updateState((prev) =>
      prev.focusedReplyId === messageId ? { ...prev, focusedReplyId: null } : prev,
    );
  }
}
