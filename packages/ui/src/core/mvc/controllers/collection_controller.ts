import { BaseController } from "./base_controller.js";

import type { CollectionModel } from "../models/collection_model.js";
import type { CollectionState } from "../types/collection_state.js";

export class CollectionController<
  TItem,
  TModel extends CollectionModel<TItem> = CollectionModel<TItem>,
> extends BaseController<CollectionState<TItem>, TModel> {
  syncItems(items: readonly TItem[]): void {
    this.model.syncItems(items);
  }

  selectIndex(index: number): void {
    this.model.setActiveIndex(index);
  }

  setHovered(id: string | null): void {
    this.model.setHoveredId(id);
  }

  setDragVisual(draggingId: string | null, dropIndex: number): void {
    this.model.setDragVisual(draggingId, dropIndex);
  }

  reorder(fromIndex: number, toIndex: number): readonly TItem[] {
    return this.model.reorder(fromIndex, toIndex);
  }
}
