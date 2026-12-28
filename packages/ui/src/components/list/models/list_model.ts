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
      measuredViewportHeight: null,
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

  /** The active row stays the same one when rows are added or removed around it. */
  static #followActiveRow(
    activeIndex: number,
    previousKeys: readonly string[],
    nextKeys: readonly string[],
  ): number {
    const activeKey = previousKeys[activeIndex];
    const nextIndex = activeKey === undefined ? -1 : nextKeys.indexOf(activeKey);
    return nextIndex === -1 ? Math.min(Math.max(0, activeIndex), nextKeys.length - 1) : nextIndex;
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
    const previousKeys = this.#itemKeys;
    const keysChanged = !ListModel.#sameStringArray(previousKeys, options.itemKeys);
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
    const nextWindow = this.#computeWindow(prev);
    const nextSelectedIds = this.#selectionModel.getSelectedIds();
    const nextActiveIndex = keysChanged
      ? ListModel.#followActiveRow(prev.activeIndex, previousKeys, options.itemKeys)
      : prev.activeIndex;

    this.syncStateSilent((current) => {
      if (
        current.activeIndex === nextActiveIndex &&
        ListModel.#sameWindow(current.virtualWindow, nextWindow) &&
        ListModel.#sameStringArray(current.selectedIds, nextSelectedIds)
      ) {
        return current;
      }
      return {
        ...current,
        activeIndex: nextActiveIndex,
        virtualWindow: nextWindow,
        selectedIds: nextSelectedIds,
      };
    });
  }

  setScrollOffset(scrollOffset: number, measuredViewportWidth?: number | null): void {
    this.updateState((prev) => {
      const nextWidth =
        measuredViewportWidth !== undefined ? measuredViewportWidth : prev.measuredViewportWidth;
      const next = { ...prev, scrollOffset, measuredViewportWidth: nextWidth };
      const nextWindow = this.#computeWindow(next);
      if (
        prev.scrollOffset === scrollOffset &&
        prev.measuredViewportWidth === nextWidth &&
        ListModel.#sameWindow(prev.virtualWindow, nextWindow)
      ) {
        return prev;
      }
      return { ...next, virtualWindow: nextWindow };
    });
  }

  setMeasuredViewportWidth(width: number): void {
    this.updateState((prev) => {
      if (prev.measuredViewportWidth === width) {
        return prev;
      }
      const next = { ...prev, measuredViewportWidth: width };
      return { ...next, virtualWindow: this.#computeWindow(next) };
    });
  }

  setMeasuredViewportHeight(height: number): void {
    this.updateState((prev) => {
      if (prev.measuredViewportHeight === height) {
        return prev;
      }
      const next = { ...prev, measuredViewportHeight: height };
      return { ...next, virtualWindow: this.#computeWindow(next) };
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

  #computeWindow(
    state: Pick<ListState, "measuredViewportHeight" | "measuredViewportWidth" | "scrollOffset">,
  ): VirtualWindow {
    const measuredSize = this.#horizontal
      ? state.measuredViewportWidth
      : state.measuredViewportHeight;
    return ViewportWindowController.createVirtualWindow({
      totalCount: this.#totalCount,
      itemHeight: this.#itemHeight,
      viewportHeight: measuredSize ?? this.#viewportHeight,
      scrollTop: state.scrollOffset,
      overscan: this.#overscan,
    });
  }
}
