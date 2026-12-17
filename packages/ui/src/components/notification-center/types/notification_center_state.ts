import type { NotificationFilter } from "./notification_filter.js";

export interface NotificationCenterState {
  readonly internalFilter: NotificationFilter;
  readonly controlledFilter: NotificationFilter | undefined;
}
