import type { MasonryItem } from "./masonry-item.js";

export interface MasonryColumn {
  readonly id: string;
  readonly items: readonly MasonryItem[];
}
