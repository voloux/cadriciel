import type { BreadcrumbItem } from "../types/breadcrumb_item.js";

export function getBreadcrumbItemKey(item: BreadcrumbItem): string {
  if (item.id !== undefined) {
    return item.id;
  }
  if (item.href !== undefined) {
    return `${item.label}:${item.href}`;
  }
  return item.label;
}
