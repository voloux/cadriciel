import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChatMessage } from "./chat-message.js";

export interface ChatThreadProps {
  readonly messages: readonly ChatMessage[];
  readonly currentUserId?: string | undefined;
  readonly typingUsers?: readonly string[] | undefined;
  readonly unreadCount?: number | undefined;
  readonly emptyText?: string | undefined;
  readonly onReply?: ((message: ChatMessage) => void) | undefined;
  readonly onQuickReact?: ((messageId: string) => void) | undefined;
  readonly onLongPressMessage?: ((messageId: string) => void) | undefined;
  readonly onJumpToLatest?: (() => void) | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
