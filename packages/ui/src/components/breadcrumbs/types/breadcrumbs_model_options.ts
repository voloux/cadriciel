import type { BreadcrumbItem } from "./breadcrumb_item.js";

export interface BreadcrumbsModelOptions {
  readonly items: readonly BreadcrumbItem[];
  readonly maxItems?: number | undefined;
  readonly itemsBeforeCollapse?: number | undefined;
  readonly itemsAfterCollapse?: number | undefined;
}
