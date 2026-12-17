import type { MasonryColumn } from "../types/masonry_column.js";
import type { MasonryItem } from "../types/masonry_item.js";

export function distributeMasonryColumns(
  items: readonly MasonryItem[],
  columnCount: number,
): readonly MasonryColumn[] {
  const safeCount = Math.max(1, Math.floor(columnCount));
  const buckets: MasonryItem[][] = [];
  const heights: number[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    buckets.push([]);
    heights.push(0);
  }

  for (const item of items) {
    let shortestIndex = 0;
    let shortestHeight = heights[0] ?? 0;

    for (let i = 1; i < safeCount; i += 1) {
      const candidateHeight = heights[i] ?? 0;
      if (candidateHeight < shortestHeight) {
        shortestHeight = candidateHeight;
        shortestIndex = i;
      }
    }

    const bucket = buckets[shortestIndex];
    if (bucket !== undefined) {
      bucket.push(item);
    }
    const weight =
      item.estimatedHeight !== undefined && item.estimatedHeight > 0 ? item.estimatedHeight : 1;
    heights[shortestIndex] = shortestHeight + weight;
  }

  const columns: MasonryColumn[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    const bucket = buckets[i] ?? [];
    columns.push({ id: `masonry-col-${String(i + 1)}`, items: bucket });
  }
  return columns;
}
