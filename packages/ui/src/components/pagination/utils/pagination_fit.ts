import { ViewportWindowController } from "@voloux/ui/core";

import type { PaginationFitOptions } from "../types/pagination_fit_options.js";
import type { PaginationWindowSize } from "../types/pagination_window_size.js";

export class PaginationFit {
  /** The width the row needs at most while paging, so that it is the same on every page. */
  static resolveWidth(options: PaginationFitOptions): number {
    const { metrics, totalPages, siblingCount, boundaryCount } = options;
    const entries = ViewportWindowController.createPaginationWindow({
      // The last pages have the longest numbers.
      currentPage: totalPages,
      totalPages,
      siblingCount,
      boundaryCount,
    });
    const arrows = 2 * metrics.buttonSize + metrics.gap;
    const width = entries.reduce<number>((sum, entry) => {
      const label = entry === "ellipsis" ? 0 : String(entry).length * metrics.digitWidth;
      return sum + metrics.gap + Math.max(metrics.buttonSize, label + metrics.inset);
    }, arrows);
    return Math.ceil(width);
  }

  /** The most pages that fit, up to the ones asked for. `undefined` if not even the fewest do. */
  static resolveWindow(
    options: PaginationFitOptions,
    room: number,
  ): PaginationWindowSize | undefined {
    let fitting: PaginationWindowSize | undefined;
    let next: Required<PaginationWindowSize> | undefined = { siblingCount: 0, boundaryCount: 1 };
    while (next !== undefined && PaginationFit.resolveWidth({ ...options, ...next }) <= room) {
      fitting = next;
      next = PaginationFit.#resolveLarger(next, options);
    }
    return fitting;
  }

  /** The neighbors of the current page come first, then the first and last pages. */
  static #resolveLarger(
    size: Required<PaginationWindowSize>,
    options: PaginationFitOptions,
  ): Required<PaginationWindowSize> | undefined {
    const { totalPages, siblingCount = 1, boundaryCount = 1 } = options;
    const siblings = size.siblingCount ?? 0;
    const boundaries = size.boundaryCount ?? 1;
    if (2 * (siblings + boundaries) + 3 >= totalPages) {
      return undefined;
    }
    if (siblings < Math.min(1, siblingCount)) {
      return { siblingCount: siblings + 1, boundaryCount: boundaries };
    }
    if (boundaries < boundaryCount) {
      return { siblingCount: siblings, boundaryCount: boundaries + 1 };
    }
    return siblings < siblingCount
      ? { siblingCount: siblings + 1, boundaryCount: boundaries }
      : undefined;
  }
}
