import type { VirtualWindow } from "../types/virtual-window.js";

export function createVirtualWindow(options: {
  readonly totalCount: number;
  readonly itemHeight: number;
  readonly viewportHeight: number;
  readonly scrollTop: number;
  readonly overscan?: number | undefined;
}): VirtualWindow {
  const totalCount = Math.max(0, Math.floor(options.totalCount));
  const itemHeight = Math.max(1, options.itemHeight);
  const viewportHeight = Math.max(0, options.viewportHeight);
  const overscan = Math.max(0, Math.floor(options.overscan ?? 3));
  const totalHeight = totalCount * itemHeight;

  if (totalCount === 0) {
    return { startIndex: 0, endIndex: -1, totalHeight: 0, offsetTop: 0, items: [] };
  }

  // Clamp to the last reachable offset: an overscrolled or stale scrollTop (list shrank while
  // scrolled) must still resolve to the final page instead of an empty window.
  const maxScrollTop = Math.max(0, totalHeight - viewportHeight);
  const clampedScrollTop = Math.max(0, Math.min(maxScrollTop, options.scrollTop));
  const visibleStart = Math.floor(clampedScrollTop / itemHeight);
  const visibleEnd = Math.ceil((clampedScrollTop + viewportHeight) / itemHeight) - 1;

  const startIndex = Math.max(0, visibleStart - overscan);
  const endIndex = Math.min(totalCount - 1, Math.max(startIndex, visibleEnd + overscan));

  const items: Array<{
    readonly index: number;
    readonly offsetTop: number;
    readonly size: number;
  }> = [];

  for (let i = startIndex; i <= endIndex; i += 1) {
    items.push({ index: i, offsetTop: i * itemHeight, size: itemHeight });
  }

  return { startIndex, endIndex, totalHeight, offsetTop: startIndex * itemHeight, items };
}
