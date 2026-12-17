import { BaseController, RovingFocusController, SelectionController } from "@voloux/ui/core";

import { ListModel } from "../models/list_model.js";
import { readListClientWidth } from "../utils/read_list_client_width.js";

import type { RovingFocusKey } from "@voloux/ui/core";

import type { ListModelOptions } from "../types/list_model_options.js";
import type { ListScrollMetrics } from "../types/list_scroll_metrics.js";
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
    const width = readListClientWidth(node);
    if (width !== null) {
      this.model.setMeasuredViewportWidth(width);
    }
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
