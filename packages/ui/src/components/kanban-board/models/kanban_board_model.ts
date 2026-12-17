import { BaseModel, CollectionModel } from "@voloux/ui/core";

import type { KanbanBoardModelOptions } from "../types/kanban_board_model_options.js";
import type { KanbanBoardState } from "../types/kanban_board_state.js";
import type { KanbanColumn } from "../types/kanban_column.js";
import type { KanbanDropTarget } from "../types/kanban_drop_target.js";

export class KanbanBoardModel extends BaseModel<KanbanBoardState> {
  readonly #collectionModel: CollectionModel<KanbanColumn>;

  constructor(options: KanbanBoardModelOptions) {
    super({
      announcement: "",
      draggingCardId: null,
      dropTarget: null,
      draggingColumnId: null,
      columnDropIndex: null,
      hoveredCardId: null,
      focusedCardId: null,
      hoveredBtnKey: null,
      focusedBtnKey: null,
      focusRingCardId: null,
    });
    this.#collectionModel = new CollectionModel<KanbanColumn>(options.columns);
  }

  getCollectionModel(): CollectionModel<KanbanColumn> {
    return this.#collectionModel;
  }

  getColumns(): readonly KanbanColumn[] {
    return this.#collectionModel.getState().items;
  }

  syncColumns(columns: readonly KanbanColumn[]): void {
    this.#collectionModel.syncItems(columns);
  }

  setAnnouncement(announcement: string): void {
    this.updateState((prev) =>
      prev.announcement === announcement ? prev : { ...prev, announcement },
    );
  }

  setCardDragVisual(draggingCardId: string | null, dropTarget: KanbanDropTarget | null): void {
    this.updateState((prev) => {
      const sameTarget =
        prev.dropTarget?.columnId === dropTarget?.columnId &&
        prev.dropTarget?.index === dropTarget?.index &&
        prev.dropTarget?.beforeIndex === dropTarget?.beforeIndex;
      if (prev.draggingCardId === draggingCardId && sameTarget) {
        return prev;
      }
      return { ...prev, draggingCardId, dropTarget };
    });
  }

  setColumnDragVisual(draggingColumnId: string | null, columnDropIndex: number | null): void {
    this.#collectionModel.setDragVisual(draggingColumnId, columnDropIndex ?? -1);
    this.updateState((prev) =>
      prev.draggingColumnId === draggingColumnId && prev.columnDropIndex === columnDropIndex
        ? prev
        : { ...prev, draggingColumnId, columnDropIndex },
    );
  }

  setHoveredCardId(id: string | null): void {
    this.updateState((prev) => (prev.hoveredCardId === id ? prev : { ...prev, hoveredCardId: id }));
  }

  clearHoveredCardId(id: string): void {
    this.updateState((prev) =>
      prev.hoveredCardId === id ? { ...prev, hoveredCardId: null } : prev,
    );
  }

  setFocusedCard(id: string, showRing: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      focusedCardId: id,
      focusRingCardId: showRing ? id : prev.focusRingCardId,
    }));
  }

  clearFocusedCard(id: string): void {
    this.updateState((prev) => ({
      ...prev,
      focusedCardId: prev.focusedCardId === id ? null : prev.focusedCardId,
      focusRingCardId: prev.focusRingCardId === id ? null : prev.focusRingCardId,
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

  setFocusedBtn(cardId: string, key: string, showRing: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      focusedCardId: cardId,
      focusedBtnKey: showRing ? key : prev.focusedBtnKey,
    }));
  }

  clearFocusedBtnKey(key: string): void {
    this.updateState((prev) =>
      prev.focusedBtnKey === key ? { ...prev, focusedBtnKey: null } : prev,
    );
  }
}
