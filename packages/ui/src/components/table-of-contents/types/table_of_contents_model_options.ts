import type { TableOfContentsItem } from "./table_of_contents_item.js";

export interface TableOfContentsModelOptions {
  readonly items: readonly TableOfContentsItem[];
  readonly activeId?: string | undefined;
  readonly compact?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
}
