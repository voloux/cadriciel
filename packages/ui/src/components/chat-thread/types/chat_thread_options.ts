export interface ChatThreadOptions {
  readonly messageCount: number;
  readonly typingUsers?: readonly string[] | undefined;
  readonly unreadCount: number;
  readonly reducedMotion: boolean;
}
