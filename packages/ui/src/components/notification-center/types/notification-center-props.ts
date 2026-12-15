import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { NotificationFilter } from "./notification-filter.js";
import type { NotificationItem } from "./notification-item.js";

export interface NotificationCenterProps {
  readonly items: readonly NotificationItem[];
  readonly filter?: NotificationFilter | undefined;
  readonly defaultFilter?: NotificationFilter | undefined;
  readonly title?: string | undefined;
  readonly emptyTitle?: string | undefined;
  readonly emptyDescription?: string | undefined;
  readonly onFilterChange?: ((filter: NotificationFilter) => void) | undefined;
  readonly onMarkRead?: ((id: string) => void) | undefined;
  readonly onMarkAllRead?: (() => void) | undefined;
  readonly onArchive?: ((id: string) => void) | undefined;
  readonly onSelect?: ((item: NotificationItem) => void) | undefined;
  readonly onRefresh?: (() => void) | undefined;
  readonly refreshing?: boolean | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
