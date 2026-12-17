import type { BoundingRect } from "@voloux/ui/core";

import type { BreadcrumbItem } from "./breadcrumb_item.js";

export interface BreadcrumbsState {
  readonly menuOpen: boolean;
  readonly hoveredKey: string | null;
  readonly ellipsisHovered: boolean;
  readonly hoveredHiddenKey: string | null;
  readonly focusedHiddenIndex: number;
  readonly anchorRect: BoundingRect;
  readonly floatingRect: BoundingRect;
  readonly leadingItems: readonly BreadcrumbItem[];
  readonly hiddenItems: readonly BreadcrumbItem[];
  readonly trailingItems: readonly BreadcrumbItem[];
}
