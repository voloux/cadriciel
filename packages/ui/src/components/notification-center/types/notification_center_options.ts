import type { NotificationFilter } from "./notification_filter.js";

export interface NotificationCenterOptions {
  readonly filter?: NotificationFilter | undefined;
  readonly defaultFilter?: NotificationFilter | undefined;
}
