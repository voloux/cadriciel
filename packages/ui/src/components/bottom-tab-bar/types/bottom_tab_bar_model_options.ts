import type { BottomTabItem } from "./bottom_tab_item.js";

export interface BottomTabBarModelOptions {
  readonly items: readonly BottomTabItem[];
  readonly activeId: string;
}
