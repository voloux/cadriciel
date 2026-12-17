import { BaseModel, SelectionModel, ViewportWindowController } from "@voloux/ui/core";

import type { VirtualWindow } from "@voloux/ui/core";

import type { ListModelOptions } from "../types/list_model_options.js";
import type { ListState } from "../types/list_state.js";

export class ListModel extends BaseModel<ListState> {
  #itemKeys: readonly string[];
  #totalCount: number;
  #itemHeight: number;
  #viewportHeight: number;
  #overscan: number;
  #horizontal: boolean;
  #selectionModel: SelectionModel;

  constructor(options: ListModelOptions) {
    const selectionModel = new SelectionModel({ mode: "single", items: options.itemKeys });
    const virtualWindow = ViewportWindowController.createVirtualWindow({
      totalCount: options.totalCount,
      itemHeight: options.itemHeight,
      viewportHeight: options.viewportHeight,
      scrollTop: 0,
      overscan: options.overscan,
    });

    super({
      scrollOffset: 0,
      measuredViewportWidth: null,
      virtualWindow,
      activeIndex: options.totalCount > 0 ? 0 : -1,
      selectedIds: selectionModel.getSelectedIds(),
    });

    this.#itemKeys = options.itemKeys;
    this.#totalCount = options.totalCount;
    this.#itemHeight = options.itemHeight;
    this.#viewportHeight = options.viewportHeight;
    this.#overscan = options.overscan;
    this.#horizontal = options.horizontal;
    this.#selectionModel = selectionModel;
  }

  static #sameStringArray(left: readonly string[], right: readonly string[]): boolean {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) {
        return false;
      }
    }
    return true;
  }

  static #sameWindow(left: VirtualWindow, right: VirtualWindow): boolean {
    return (
      left.startIndex === right.startIndex &&
      left.endIndex === right.endIndex &&
      left.totalHeight === right.totalHeight &&
      left.offsetTop === right.offsetTop &&
      left.items.length === right.items.length
    );
  }

  getSelectionModel(): SelectionModel {
    return this.#selectionModel;
  }

  getTotalCount(): number {
    return this.#totalCount;
  }

  isHorizontal(): boolean {
    return this.#horizontal;
  }

  syncOptions(options: ListModelOptions): void {
    const keysChanged = !ListModel.#sameStringArray(this.#itemKeys, options.itemKeys);
    this.#itemKeys = options.itemKeys;
    this.#totalCount = options.totalCount;
    this.#itemHeight = options.itemHeight;
    this.#viewportHeight = options.viewportHeight;
    this.#overscan = options.overscan;
    this.#horizontal = options.horizontal;

    if (keysChanged) {
      this.#selectionModel = new SelectionModel({
        mode: "single",
        items: options.itemKeys,
        initialSelected: this.#selectionModel.getSelectedIds(),
      });
    }

    const prev = this.getState();
    const nextWindow = this.#computeWindow(prev.scrollOffset, prev.measuredViewportWidth);
    const nextSelectedIds = this.#selectionModel.getSelectedIds();

    this.syncStateSilent((current) => {
      if (
        ListModel.#sameWindow(current.virtualWindow, nextWindow) &&
        ListModel.#sameStringArray(current.selectedIds, nextSelectedIds)
      ) {
        return current;
      }
      return { ...current, virtualWindow: nextWindow, selectedIds: nextSelectedIds };
    });
  }

  setScrollOffset(scrollOffset: number, measuredViewportWidth?: number | null): void {
    this.updateState((prev) => {
      const nextWidth =
        measuredViewportWidth !== undefined ? measuredViewportWidth : prev.measuredViewportWidth;
      const nextWindow = this.#computeWindow(scrollOffset, nextWidth);
      if (
        prev.scrollOffset === scrollOffset &&
        prev.measuredViewportWidth === nextWidth &&
        ListModel.#sameWindow(prev.virtualWindow, nextWindow)
      ) {
        return prev;
      }
      return { ...prev, scrollOffset, measuredViewportWidth: nextWidth, virtualWindow: nextWindow };
    });
  }

  setMeasuredViewportWidth(width: number): void {
    this.updateState((prev) => {
      if (prev.measuredViewportWidth === width) {
        return prev;
      }
      const nextWindow = this.#computeWindow(prev.scrollOffset, width);
      return { ...prev, measuredViewportWidth: width, virtualWindow: nextWindow };
    });
  }

  setActiveIndex(index: number): void {
    this.updateState((prev) =>
      prev.activeIndex === index ? prev : { ...prev, activeIndex: index },
    );
  }

  selectItem(id: string): readonly string[] {
    this.#selectionModel.select(id);
    const selectedIds = this.#selectionModel.getSelectedIds();
    this.updateState((prev) =>
      ListModel.#sameStringArray(prev.selectedIds, selectedIds) ? prev : { ...prev, selectedIds },
    );
    return selectedIds;
  }

  #computeWindow(scrollOffset: number, measuredViewportWidth: number | null): VirtualWindow {
    const windowViewportSize = this.#horizontal
      ? (measuredViewportWidth ?? this.#viewportHeight)
      : this.#viewportHeight;
    return ViewportWindowController.createVirtualWindow({
      totalCount: this.#totalCount,
      itemHeight: this.#itemHeight,
      viewportHeight: windowViewportSize,
      scrollTop: scrollOffset,
      overscan: this.#overscan,
    });
  }
}
