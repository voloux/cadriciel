import type { PresentationState } from "@voloux/ui/core";

export interface ChatThreadState extends PresentationState {
  readonly initialMessageCount: number;
  readonly hoveredMessageId: string | null;
  readonly focusedReplyId: string | null;
  readonly typingText: string;
  readonly lastTypingText: string;
  readonly unreadCount: number;
  readonly lastUnreadCount: number;
  readonly reducedMotion: boolean;
}
