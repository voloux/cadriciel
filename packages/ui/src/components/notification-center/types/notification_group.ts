import type { NotificationItem } from "./notification_item.js";

export interface NotificationGroup {
  readonly category: string;
  readonly items: readonly NotificationItem[];
}
