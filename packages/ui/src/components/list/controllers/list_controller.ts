import { BaseController, RovingFocusController, SelectionController } from "@voloux/ui/core";

import { ListModel } from "../models/list_model.js";
import { readListClientHeight } from "../utils/read_list_client_height.js";
import { readListClientWidth } from "../utils/read_list_client_width.js";

import type { RovingFocusKey, VirtualWindow } from "@voloux/ui/core";

import type { ListEntry } from "../types/list_entry.js";
import type { ListModelOptions } from "../types/list_model_options.js";
import type { ListProps } from "../types/list_props.js";
import type { ListScrollMetrics } from "../types/list_scroll_metrics.js";
import type { ListSection } from "../types/list_section.js";
import type { ListState } from "../types/list_state.js";

export class ListController extends BaseController<ListState, ListModel> {
  #selectionController: SelectionController;
  #scrollOffset = 0;
  #endReachedFired = false;

  constructor(modelOrOptions: ListModel | ListModelOptions) {
    const model =
      modelOrOptions instanceof ListModel ? modelOrOptions : new ListModel(modelOrOptions);
    super(model);
    this.#selectionController = new SelectionController(model.getSelectionModel());
  }

  /** All rows in the order in which they are shown. */
  static createEntries<T>(
    source: Pick<ListProps<T>, "getItemKey" | "items" | "sections">,
  ): ReadonlyArray<ListEntry<T>> {
    const { getItemKey, items = [], sections = [] } = source;
    if (sections.length === 0) {
      return items.map((item, itemIndex) => ({
        item,
        itemIndex,
        key: getItemKey?.(item, itemIndex) ?? `item-${String(itemIndex)}`,
      }));
    }
    return sections.flatMap((section) =>
      section.items.map((item, itemIndex) => ({
        item,
        itemIndex,
        key: getItemKey?.(item, itemIndex) ?? `${section.id}-${String(itemIndex)}`,
      })),
    );
  }

  /** The place of each section's first row among all rows. */
  static resolveSectionStarts(sections: readonly ListSection[]): readonly number[] {
    let nextStart = 0;
    return sections.map((section) => {
      const start = nextStart;
      nextStart += section.items.length;
      return start;
    });
  }

  /** The rows in view, and the one that holds the focus, which must not disappear. */
  static resolveRenderedRows(virtualWindow: VirtualWindow, focusIndex: number): readonly number[] {
    const { endIndex, startIndex } = virtualWindow;
    const indices = virtualWindow.items.map((item) => item.index);
    if (focusIndex < 0 || (focusIndex >= startIndex && focusIndex <= endIndex)) {
      return indices;
    }
    return focusIndex < startIndex ? [focusIndex, ...indices] : [...indices, focusIndex];
  }

  /** The move a key stands for in a list that lies in this direction. */
  static resolveMoveKey(key: string, isHorizontal: boolean, isRtl: boolean): RovingFocusKey | null {
    if (key === "Home" || key === "End") {
      return key;
    }
    if (!isHorizontal) {
      return key === "ArrowDown" || key === "ArrowUp" ? key : null;
    }
    if (key !== "ArrowLeft" && key !== "ArrowRight") {
      return null;
    }
    return (key === "ArrowLeft") === isRtl ? "ArrowRight" : "ArrowLeft";
  }

  getSelectionController(): SelectionController {
    return this.#selectionController;
  }

  getScrollOffset(): number {
    return this.#scrollOffset;
  }

  syncOptions(options: ListModelOptions): void {
    this.model.syncOptions(options);
    this.#selectionController = new SelectionController(this.model.getSelectionModel());
  }

  measureViewportNode(node: unknown): void {
    if (this.model.isHorizontal()) {
      const width = readListClientWidth(node);
      if (width !== null) {
        this.model.setMeasuredViewportWidth(width);
      }
      return;
    }
    const height = readListClientHeight(node);
    if (height !== null) {
      this.model.setMeasuredViewportHeight(height);
    }
  }

  setActiveIndex(index: number): void {
    this.model.setActiveIndex(index);
  }

  handleScroll(
    metrics: ListScrollMetrics,
    options: {
      readonly isHorizontal: boolean;
      readonly endReachedThreshold: number;
      readonly onEndReached?: (() => void) | undefined;
    },
  ): void {
    const nextOffset = options.isHorizontal ? Math.abs(metrics.offsetX) : metrics.offsetY;
    this.#scrollOffset = nextOffset;
    const nextWidth =
      options.isHorizontal && metrics.viewportWidth > 0 ? metrics.viewportWidth : undefined;
    if (!options.isHorizontal && metrics.viewportHeight > 0) {
      this.model.setMeasuredViewportHeight(metrics.viewportHeight);
    }
    this.model.setScrollOffset(nextOffset, nextWidth);

    if (options.onEndReached !== undefined) {
      const contentSize = options.isHorizontal ? metrics.contentWidth : metrics.contentHeight;
      const viewSize = options.isHorizontal ? metrics.viewportWidth : metrics.viewportHeight;
      const remaining = contentSize - (nextOffset + viewSize);
      if (remaining <= options.endReachedThreshold) {
        if (!this.#endReachedFired) {
          this.#endReachedFired = true;
          options.onEndReached();
        }
      } else {
        this.#endReachedFired = false;
      }
    }
  }

  moveFocus(key: RovingFocusKey): number {
    const totalCount = this.model.getTotalCount();
    if (totalCount === 0) {
      return -1;
    }
    const roving = new RovingFocusController({
      count: totalCount,
      orientation: this.model.isHorizontal() ? "horizontal" : "vertical",
      wrap: false,
      initialIndex: Math.max(0, this.getState().activeIndex),
    });
    const nextIndex = roving.move(key);
    this.model.setActiveIndex(nextIndex);
    return nextIndex;
  }

  selectItem(id: string): readonly string[] {
    return this.model.selectItem(id);
  }

  protected override onUnmount(): void {
    this.#endReachedFired = false;
  }
}
