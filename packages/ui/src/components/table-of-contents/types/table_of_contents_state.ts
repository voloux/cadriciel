import type { TableOfContentsItem } from "./table_of_contents_item.js";

export interface TableOfContentsState {
  readonly expanded: boolean;
  readonly hoveredId: string | null;
  readonly activeIndex: number;
  readonly activeItem: TableOfContentsItem | undefined;
}
