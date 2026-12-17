import { BaseModel, CollectionModel } from "@voloux/ui/core";

import type { SortableItem } from "../types/sortable_item.js";
import type { SortableListModelOptions } from "../types/sortable_list_model_options.js";
import type { SortableListState } from "../types/sortable_list_state.js";

export class SortableListModel extends BaseModel<SortableListState> {
  readonly #collectionModel: CollectionModel<SortableItem>;

  constructor(options: SortableListModelOptions) {
    super({
      announcement: "",
      draggingId: null,
      dropIndex: null,
      hoveredItemId: null,
      focusedItemId: null,
      hoveredBtnKey: null,
      focusedBtnKey: null,
      focusRingItemId: null,
    });
    this.#collectionModel = new CollectionModel<SortableItem>(options.items);
  }

  getCollectionModel(): CollectionModel<SortableItem> {
    return this.#collectionModel;
  }

  getItems(): readonly SortableItem[] {
    return this.#collectionModel.getState().items;
  }

  syncItems(items: readonly SortableItem[]): void {
    this.#collectionModel.syncItems(items);
  }

  setAnnouncement(announcement: string): void {
    this.updateState((prev) =>
      prev.announcement === announcement ? prev : { ...prev, announcement },
    );
  }

  setDragVisual(draggingId: string | null, dropIndex: number | null): void {
    this.#collectionModel.setDragVisual(draggingId, dropIndex ?? -1);
    this.updateState((prev) =>
      prev.draggingId === draggingId && prev.dropIndex === dropIndex
        ? prev
        : { ...prev, draggingId, dropIndex },
    );
  }

  setHoveredItemId(id: string | null): void {
    this.#collectionModel.setHoveredId(id);
    this.updateState((prev) => (prev.hoveredItemId === id ? prev : { ...prev, hoveredItemId: id }));
  }

  clearHoveredItemId(id: string): void {
    this.updateState((prev) =>
      prev.hoveredItemId === id ? { ...prev, hoveredItemId: null } : prev,
    );
  }

  setFocusedItem(id: string, showRing: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      focusedItemId: id,
      focusRingItemId: showRing ? id : prev.focusRingItemId,
    }));
  }

  clearFocusedItem(id: string): void {
    this.updateState((prev) => ({
      ...prev,
      focusedItemId: prev.focusedItemId === id ? null : prev.focusedItemId,
      focusRingItemId: prev.focusRingItemId === id ? null : prev.focusRingItemId,
    }));
  }

  setHoveredBtnKey(key: string | null): void {
    this.updateState((prev) =>
      prev.hoveredBtnKey === key ? prev : { ...prev, hoveredBtnKey: key },
    );
  }

  clearHoveredBtnKey(key: string): void {
    this.updateState((prev) =>
      prev.hoveredBtnKey === key ? { ...prev, hoveredBtnKey: null } : prev,
    );
  }

  setFocusedBtn(itemId: string, key: string, showRing: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      focusedItemId: itemId,
      focusedBtnKey: showRing ? key : prev.focusedBtnKey,
    }));
  }

  clearFocusedBtnKey(key: string): void {
    this.updateState((prev) =>
      prev.focusedBtnKey === key ? { ...prev, focusedBtnKey: null } : prev,
    );
  }
}
