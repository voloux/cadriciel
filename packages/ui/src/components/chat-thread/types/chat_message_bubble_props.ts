import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChatMessage } from "./chat_message.js";

export interface ChatMessageBubbleProps {
  readonly message: ChatMessage;
  readonly isOwn: boolean;
  readonly bubbleRadii: PrimitiveStyle;
  readonly bubbleBackground: string;
  readonly bubbleForeground: string;
  readonly sansFont: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onReply: ((message: ChatMessage) => void) | undefined;
  readonly onQuickReact: ((messageId: string) => void) | undefined;
  readonly onLongPressMessage: ((messageId: string) => void) | undefined;
}
