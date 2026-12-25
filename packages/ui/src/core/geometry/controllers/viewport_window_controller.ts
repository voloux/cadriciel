import type { PaginationWindowOptions } from "../types/pagination_window_options.js";
import type { RevealOffsetOptions } from "../types/reveal_offset_options.js";
import type { VirtualWindow } from "../types/virtual_window.js";
import type { VirtualWindowOptions } from "../types/virtual_window_options.js";

export class ViewportWindowController {
  static createVirtualWindow(options: VirtualWindowOptions): VirtualWindow {
    const totalCount = Math.max(0, Math.floor(options.totalCount));
    const itemHeight = Math.max(1, options.itemHeight);
    const viewportHeight = Math.max(0, options.viewportHeight);
    const overscan = Math.max(0, Math.floor(options.overscan ?? 3));
    const totalHeight = totalCount * itemHeight;

    if (totalCount === 0) {
      return { startIndex: 0, endIndex: -1, totalHeight: 0, offsetTop: 0, items: [] };
    }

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

  /** The items in view, and one that must stay rendered, such as the one that holds the focus. */
  static resolveRenderedIndices(
    virtualWindow: VirtualWindow,
    keptIndex: number,
  ): readonly number[] {
    const { endIndex, startIndex } = virtualWindow;
    const indices = virtualWindow.items.map((item) => item.index);
    if (keptIndex < 0 || (keptIndex >= startIndex && keptIndex <= endIndex)) {
      return indices;
    }
    return keptIndex < startIndex ? [keptIndex, ...indices] : [...indices, keptIndex];
  }

  /** Scroll position that shows a whole item and moves the list as little as possible. */
  static resolveRevealOffset(options: RevealOffsetOptions): number {
    const top = options.index * options.itemHeight;
    const lowestVisible = top + options.itemHeight - options.viewportHeight;
    return Math.max(0, Math.min(top, Math.max(lowestVisible, options.scrollTop)));
  }

  static createPaginationWindow(
    options: PaginationWindowOptions,
  ): ReadonlyArray<number | "ellipsis"> {
    const totalPages = Math.max(0, Math.floor(options.totalPages));
    if (totalPages === 0) {
      return [];
    }
    const currentPage = Math.max(1, Math.min(totalPages, Math.floor(options.currentPage)));
    const siblingCount = Math.max(0, Math.floor(options.siblingCount ?? 1));
    const boundaryCount = Math.max(1, Math.floor(options.boundaryCount ?? 1));

    const maxVisibleWithoutEllipsis = boundaryCount * 2 + siblingCount * 2 + 3;
    if (totalPages <= maxVisibleWithoutEllipsis) {
      return Array.from({ length: totalPages }, (_unused, index) => index + 1);
    }

    const result: Array<number | "ellipsis"> = [];

    const leftSiblingStart = Math.max(
      Math.min(currentPage - siblingCount, totalPages - boundaryCount - siblingCount * 2 - 1),
      boundaryCount + 2,
    );
    const rightSiblingEnd = Math.min(
      Math.max(currentPage + siblingCount, boundaryCount + siblingCount * 2 + 2),
      totalPages - boundaryCount - 1,
    );

    for (let page = 1; page <= boundaryCount; page += 1) {
      result.push(page);
    }

    if (leftSiblingStart > boundaryCount + 2) {
      result.push("ellipsis");
    } else if (boundaryCount + 1 < totalPages - boundaryCount) {
      result.push(boundaryCount + 1);
    }

    for (let page = leftSiblingStart; page <= rightSiblingEnd; page += 1) {
      result.push(page);
    }

    if (rightSiblingEnd < totalPages - boundaryCount - 1) {
      result.push("ellipsis");
    } else if (totalPages - boundaryCount > boundaryCount) {
      result.push(totalPages - boundaryCount);
    }

    for (let page = totalPages - boundaryCount + 1; page <= totalPages; page += 1) {
      if (!result.includes(page)) {
        result.push(page);
      }
    }

    return result;
  }

  createVirtualWindow(options: VirtualWindowOptions): VirtualWindow {
    return ViewportWindowController.createVirtualWindow(options);
  }

  createPaginationWindow(options: PaginationWindowOptions): ReadonlyArray<number | "ellipsis"> {
    return ViewportWindowController.createPaginationWindow(options);
  }
}
