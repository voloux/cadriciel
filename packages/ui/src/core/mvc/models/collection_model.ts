import { BaseModel } from "./base_model.js";

import type { CollectionState } from "../types/collection_state.js";

export class CollectionModel<TItem> extends BaseModel<CollectionState<TItem>> {
  constructor(initialItems: readonly TItem[] = []) {
    super({
      items: initialItems,
      activeIndex: initialItems.length > 0 ? 0 : -1,
      hoveredId: null,
      draggingId: null,
      dropIndex: -1,
    });
  }

  syncItems(items: readonly TItem[]): void {
    this.syncStateSilent((prev) => (prev.items === items ? prev : { ...prev, items }));
  }

  setActiveIndex(activeIndex: number): void {
    this.updateState((prev) =>
      prev.activeIndex === activeIndex ? prev : { ...prev, activeIndex },
    );
  }

  setHoveredId(hoveredId: string | null): void {
    this.updateState((prev) => (prev.hoveredId === hoveredId ? prev : { ...prev, hoveredId }));
  }

  setDragVisual(draggingId: string | null, dropIndex: number): void {
    this.updateState((prev) =>
      prev.draggingId === draggingId && prev.dropIndex === dropIndex
        ? prev
        : { ...prev, draggingId, dropIndex },
    );
  }

  reorder(fromIndex: number, toIndex: number): readonly TItem[] {
    const { items } = this.getState();
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= items.length ||
      toIndex >= items.length
    ) {
      return items;
    }
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    if (moved !== undefined) {
      next.splice(toIndex, 0, moved);
    }
    this.updateState((prev) => ({ ...prev, items: next }));
    return next;
  }
}
