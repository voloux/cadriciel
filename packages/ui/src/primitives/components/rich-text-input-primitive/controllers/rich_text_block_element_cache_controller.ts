import type { ReactElement } from "react";

import type { RichTextBlock } from "@voloux/ui/core";

import type { RichTextCachedBlock } from "../types/rich_text_cached_block.js";

/**
 * Reuses rendered block elements across renders. Blocks are immutable, so an unchanged block object
 * at the same index and list number can return its previous element, and React skips reconciling it
 * entirely while the user types elsewhere in a long document.
 */
export class RichTextBlockElementCacheController {
  #entries = new WeakMap<RichTextBlock, RichTextCachedBlock>();
  #dependencies: readonly unknown[] = [];

  /** Drops every cached element when a render-wide dependency (theme, flags, remount key) changes. */
  prepare(dependencies: readonly unknown[]): void {
    const previous = this.#dependencies;
    const unchanged =
      dependencies.length === previous.length &&
      dependencies.every((value, index) => Object.is(value, previous[index]));
    if (!unchanged) {
      this.#entries = new WeakMap();
      this.#dependencies = dependencies;
    }
  }

  resolve(
    block: RichTextBlock,
    index: number,
    number: number,
    isFirst: boolean,
    create: () => ReactElement,
  ): ReactElement {
    const cached = this.#entries.get(block);
    if (cached?.index === index && cached.number === number && cached.isFirst === isFirst) {
      return cached.element;
    }
    const element = create();
    this.#entries.set(block, { index, number, isFirst, element });
    return element;
  }
}
