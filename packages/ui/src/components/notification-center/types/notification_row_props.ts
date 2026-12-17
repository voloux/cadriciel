import type { NotificationItem } from "./notification_item.js";

export interface NotificationRowProps {
  readonly item: NotificationItem;
  readonly index: number;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onSelect: ((item: NotificationItem) => void) | undefined;
  readonly onMarkRead: ((id: string) => void) | undefined;
  readonly onArchive: ((id: string) => void) | undefined;
}
