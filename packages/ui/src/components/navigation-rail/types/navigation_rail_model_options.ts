import type { NavigationRailItem } from "./navigation_rail_item.js";

export interface NavigationRailModelOptions {
  readonly items: readonly NavigationRailItem[];
  readonly activeId: string;
  readonly expanded?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
}
