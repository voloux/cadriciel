import type { ChatMessageStatus } from "./chat_message_status.js";

export interface ChatMessage {
  readonly id: string;
  readonly senderId: string;
  readonly senderName: string;
  readonly body: string;
  readonly timestamp: string;
  readonly dateLabel?: string | undefined;
  readonly isCurrentUser?: boolean | undefined;
  readonly status?: ChatMessageStatus | undefined;
  readonly replyToSender?: string | undefined;
  readonly replyToPreview?: string | undefined;
  readonly avatarText?: string | undefined;
}
