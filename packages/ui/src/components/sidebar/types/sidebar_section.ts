import type { SidebarItem } from "./sidebar_item.js";

export interface SidebarSection {
  readonly id: string;
  readonly title?: string | undefined;
  readonly collapsible?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly items: readonly SidebarItem[];
}
