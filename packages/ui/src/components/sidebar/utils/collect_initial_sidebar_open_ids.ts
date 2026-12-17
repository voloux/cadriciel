import type { SidebarItem } from "../types/sidebar_item.js";
import type { SidebarSection } from "../types/sidebar_section.js";

export function collectInitialSidebarOpenIds(sections: readonly SidebarSection[]): string[] {
  const openIds: string[] = [];

  const visitItems = (items: readonly SidebarItem[]): void => {
    for (const item of items) {
      if (item.children !== undefined && item.children.length > 0) {
        if (item.defaultOpen === true) {
          openIds.push(`item:${item.id}`);
        }
        visitItems(item.children);
      }
    }
  };

  for (const section of sections) {
    if (section.collapsible === true && section.defaultOpen !== false) {
      openIds.push(`section:${section.id}`);
    }
    visitItems(section.items);
  }

  return openIds;
}
