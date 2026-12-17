import type { MasonryItem } from "./masonry_item.js";

export interface MasonryColumn {
  readonly id: string;
  readonly items: readonly MasonryItem[];
}
