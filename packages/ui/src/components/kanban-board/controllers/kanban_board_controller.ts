import { BaseController, CollectionController, isBrowserShortcut } from "@voloux/ui/core";

import {
  applyDragStyle,
  DomInteractionController,
  EdgeScrollController,
} from "../../../shared/index.js";
import { isNestedInteractiveEvent } from "../../card/index.js";
import { KANBAN_DRAG_SETTLE_TRANSITION } from "../constants/kanban_drag_settle_transition.js";
import { KANBAN_PENDING_FOCUS_TTL_MS } from "../constants/kanban_pending_focus_ttl_ms.js";
import { KanbanBoardModel } from "../models/kanban_board_model.js";
import { readKanbanNodeRect } from "../utils/read_kanban_node_rect.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { KanbanBoardModelOptions } from "../types/kanban_board_model_options.js";
import type { KanbanBoardState } from "../types/kanban_board_state.js";
import type { KanbanCard } from "../types/kanban_card.js";
import type { KanbanColumn } from "../types/kanban_column.js";
import type { KanbanColumnDragState } from "../types/kanban_column_drag_state.js";
import type { KanbanDragContext } from "../types/kanban_drag_context.js";
import type { KanbanDragState } from "../types/kanban_drag_state.js";
import type { KanbanDropTarget } from "../types/kanban_drop_target.js";
import type { KanbanKeyEvent } from "../types/kanban_key_event.js";
import type { KanbanMoveEvent } from "../types/kanban_move_event.js";
import type { KanbanPendingFocus } from "../types/kanban_pending_focus.js";
import type { KanbanPointerEvent } from "../types/kanban_pointer_event.js";

export class KanbanBoardController extends BaseController<KanbanBoardState, KanbanBoardModel> {
  readonly #collectionController: CollectionController<KanbanColumn>;
  readonly #edgeScroll = new EdgeScrollController();
  #drag: KanbanDragState | null = null;
  #dropTarget: KanbanDropTarget | null = null;
  #columnDrag: KanbanColumnDragState | null = null;
  #columnDropIndex: number | null = null;
  #touchTimer: ReturnType<typeof setTimeout> | null = null;
  #pendingFocus: KanbanPendingFocus | null = null;

  constructor(modelOrOptions: KanbanBoardModel | KanbanBoardModelOptions) {
    const model =
      modelOrOptions instanceof KanbanBoardModel
        ? modelOrOptions
        : new KanbanBoardModel(modelOrOptions);
    super(model);
    this.#collectionController = new CollectionController<KanbanColumn>(model.getCollectionModel());
  }

  getCollectionController(): CollectionController<KanbanColumn> {
    return this.#collectionController;
  }

  syncColumns(columns: readonly KanbanColumn[]): void {
    this.model.syncColumns(columns);
  }

  consumePendingFocus(
    columns: readonly KanbanColumn[],
    columnHeaderNodes: ReadonlyMap<string, unknown>,
    cardNodes: ReadonlyMap<string, unknown>,
    buttonNodes: ReadonlyMap<string, unknown>,
  ): void {
    const pending = this.#pendingFocus;
    if (pending === null) {
      return;
    }
    if (Date.now() - pending.requestedAt > KANBAN_PENDING_FOCUS_TTL_MS) {
      this.#pendingFocus = null;
      return;
    }
    if (pending.sourceColumns === columns) {
      return;
    }
    this.#pendingFocus = null;
    if (pending.kind === "column") {
      const headerNode = columnHeaderNodes.get(pending.id);
      DomInteractionController.focusDomElement(headerNode);
      DomInteractionController.scrollIntoView(headerNode);
      return;
    }
    const columnIndex = columns.findIndex((col) =>
      col.cards.some((card) => card.id === pending.id),
    );
    if (columnIndex === -1) {
      return;
    }
    const canUseButton =
      (pending.part === "prev" && columnIndex > 0) ||
      (pending.part === "next" && columnIndex < columns.length - 1);
    const cardNode = cardNodes.get(pending.id);
    DomInteractionController.focusDomElement(
      canUseButton ? buttonNodes.get(`${pending.part}-${pending.id}`) : cardNode,
    );
    // Browsers leave parts of a focused element out of sight at the side.
    DomInteractionController.scrollIntoView(cardNode);
  }

  clearTouchTimer(): void {
    if (this.#touchTimer !== null) {
      clearTimeout(this.#touchTimer);
      this.#touchTimer = null;
    }
  }

  moveCardByDelta(
    card: KanbanCard,
    columnIndex: number,
    delta: -1 | 1,
    focusPart: "card" | "prev" | "next",
    onMoveCard?: (event: KanbanMoveEvent) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    const columns = this.model.getColumns();
    const fromColumn = columns[columnIndex];
    const toColumn = columns[columnIndex + delta];
    if (fromColumn === undefined || toColumn === undefined) {
      return false;
    }
    this.#pendingFocus = {
      kind: "card",
      id: card.id,
      part: focusPart,
      sourceColumns: columns,
      requestedAt: Date.now(),
    };
    onTactile?.("snap");
    this.model.setAnnouncement(
      `Moved "${card.title}" from ${fromColumn.title} to ${toColumn.title}`,
    );
    onMoveCard?.({
      cardId: card.id,
      fromColumnId: fromColumn.id,
      toColumnId: toColumn.id,
      toIndex: toColumn.cards.length,
    });
    return true;
  }

  moveCardWithinColumn(
    card: KanbanCard,
    columnIndex: number,
    cardIndex: number,
    delta: -1 | 1,
    onMoveCard?: (event: KanbanMoveEvent) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    const columns = this.model.getColumns();
    const column = columns[columnIndex];
    if (column === undefined) {
      return false;
    }
    const nextIndex = cardIndex + delta;
    if (nextIndex < 0 || nextIndex >= column.cards.length) {
      return false;
    }
    this.#pendingFocus = {
      kind: "card",
      id: card.id,
      part: "card",
      sourceColumns: columns,
      requestedAt: Date.now(),
    };
    onTactile?.("snap");
    this.model.setAnnouncement(
      `Moved "${card.title}" to position ${String(nextIndex + 1)} in ${column.title}`,
    );
    onMoveCard?.({
      cardId: card.id,
      fromColumnId: column.id,
      toColumnId: column.id,
      toIndex: nextIndex,
    });
    return true;
  }

  clearCardDragState(
    cardNodes: ReadonlyMap<string, unknown>,
    reducedMotion: boolean,
    event?: KanbanPointerEvent,
  ): void {
    this.clearTouchTimer();
    this.#edgeScroll.end();
    const drag = this.#drag;
    try {
      DomInteractionController.safeReleasePointerCapture(
        event?.currentTarget ?? drag?.target,
        drag?.pointerId,
      );
    } finally {
      if (drag !== null) {
        const cardNode = cardNodes.get(drag.card.id);
        applyDragStyle(cardNode, "", reducedMotion ? "none" : KANBAN_DRAG_SETTLE_TRANSITION);
      }
      this.#drag = null;
      this.#dropTarget = null;
      this.model.setCardDragVisual(null, null);
    }
  }

  clearColumnDragState(
    columnNodes: ReadonlyMap<string, unknown>,
    reducedMotion: boolean,
    event?: KanbanPointerEvent,
  ): void {
    this.clearTouchTimer();
    this.#edgeScroll.end();
    const drag = this.#columnDrag;
    try {
      DomInteractionController.safeReleasePointerCapture(
        event?.currentTarget ?? drag?.target,
        drag?.pointerId,
      );
    } finally {
      if (drag !== null) {
        const colNode = columnNodes.get(drag.columnId);
        applyDragStyle(colNode, "", reducedMotion ? "none" : KANBAN_DRAG_SETTLE_TRANSITION);
      }
      this.#columnDrag = null;
      this.#columnDropIndex = null;
      this.model.setColumnDragVisual(null, null);
    }
  }

  handleGlobalEscape(
    cardNodes: ReadonlyMap<string, unknown>,
    columnNodes: ReadonlyMap<string, unknown>,
    reducedMotion: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (this.#drag !== null) {
      this.clearCardDragState(cardNodes, reducedMotion);
    }
    if (this.#columnDrag !== null) {
      this.clearColumnDragState(columnNodes, reducedMotion);
    }
    onTactile?.("selection");
    this.model.setAnnouncement("Drag cancelled");
  }

  handleCardPointerDown(
    event: KanbanPointerEvent,
    card: KanbanCard,
    columnId: string,
    cardIndex: number,
    context: KanbanDragContext,
  ): void {
    if (!context.dndEnabled || event.button !== 0 || isNestedInteractiveEvent(event)) {
      return;
    }
    this.clearTouchTimer();
    const isTouchPending = event.pointerType === "touch" && context.touchLongPressToDrag;
    if (!isTouchPending) {
      DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    }
    const nextDrag: KanbanDragState = {
      card,
      fromColumnId: columnId,
      fromIndex: cardIndex,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      target: event.currentTarget,
      isTouchPending,
      touchReady: !isTouchPending,
      active: false,
    };
    this.#drag = nextDrag;
    this.#edgeScroll.begin(context.boardNode, context.isRtl);

    if (isTouchPending) {
      this.#touchTimer = setTimeout(() => {
        this.#touchTimer = null;
        if (this.#drag === nextDrag) {
          nextDrag.touchReady = true;
          nextDrag.active = true;
          DomInteractionController.safeSetPointerCapture(nextDrag.target, nextDrag.pointerId);
          this.model.setCardDragVisual(nextDrag.card.id, this.#dropTarget);
          context.onTactile?.("dragStart");
        }
      }, context.longPressDelayMs);
    }
  }

  handleCardPointerMove(event: KanbanPointerEvent, context: KanbanDragContext): void {
    const drag = this.#drag;
    if (drag === null) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const dist = Math.hypot(dx, dy);

    if (drag.isTouchPending && !drag.touchReady) {
      if (dist >= Math.max(4, context.activationDistancePx)) {
        this.clearTouchTimer();
        this.#drag = null;
      }
      return;
    }

    if (!drag.active && dist < context.activationDistancePx) {
      return;
    }
    if (!drag.active) {
      drag.active = true;
      this.model.setCardDragVisual(drag.card.id, this.#dropTarget);
      context.onTactile?.("dragStart");
    }
    this.#dragCard(drag, event.clientX, event.clientY, context);
  }

  /** Keeps the card at the pointer, also while the board scrolls, and finds the place below it. */
  #dragCard(
    drag: KanbanDragState,
    clientX: number,
    clientY: number,
    context: KanbanDragContext,
  ): void {
    const dx = clientX - drag.startX + this.#edgeScroll.readDistance().x;
    const dy = clientY - drag.startY;
    const cardNode = context.cardNodes.get(drag.card.id);
    const tilt = Math.max(-3, Math.min(3, dx * 0.03));
    const dragTransform = context.reducedMotion
      ? `translate3d(${String(dx)}px, ${String(dy)}px, 0)`
      : `translate3d(${String(dx)}px, ${String(dy)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
    applyDragStyle(cardNode, dragTransform, "none");
    this.#edgeScroll.follow({
      axis: "x",
      pointerPos: clientX,
      edgePx: context.autoScrollEdgePx,
      onScroll: () => {
        this.#dragCard(drag, clientX, clientY, context);
      },
    });

    const nextTarget = this.#resolveDropTarget(clientX, clientY, drag, context);
    const prevTarget = this.#dropTarget;
    if (prevTarget?.columnId !== nextTarget?.columnId || prevTarget?.index !== nextTarget?.index) {
      this.#dropTarget = nextTarget;
      this.model.setCardDragVisual(drag.card.id, nextTarget);
      context.onTactile?.("dragMove");
    }
  }

  handleCardPointerUp(event: KanbanPointerEvent, context: KanbanDragContext): void {
    const drag = this.#drag;
    if (drag === null) {
      return;
    }
    const target = drag.active
      ? this.#resolveDropTarget(event.clientX, event.clientY, drag, context)
      : null;
    this.clearCardDragState(context.cardNodes, context.reducedMotion, event);
    if (
      target !== null &&
      (target.columnId !== drag.fromColumnId || target.index !== drag.fromIndex)
    ) {
      const columns = this.model.getColumns();
      context.onTactile?.("snap");
      const fromTitle = columns.find((col) => col.id === drag.fromColumnId)?.title;
      const toTitle = columns.find((col) => col.id === target.columnId)?.title;
      if (fromTitle === undefined || toTitle === undefined) {
        this.model.setAnnouncement(`Moved "${drag.card.title}"`);
      } else if (target.columnId === drag.fromColumnId) {
        this.model.setAnnouncement(
          `Moved "${drag.card.title}" to position ${String(target.index + 1)} in ${toTitle}`,
        );
      } else {
        this.model.setAnnouncement(`Moved "${drag.card.title}" from ${fromTitle} to ${toTitle}`);
      }
      context.onMoveCard?.({
        cardId: drag.card.id,
        fromColumnId: drag.fromColumnId,
        toColumnId: target.columnId,
        toIndex: target.index,
      });
    }
  }

  handleColumnPointerDown(
    event: KanbanPointerEvent,
    columnId: string,
    columnTitle: string,
    columnIndex: number,
    context: KanbanDragContext,
  ): void {
    if (!context.dndEnabled || context.onMoveColumn === undefined || event.button !== 0) {
      return;
    }
    this.clearTouchTimer();
    const isTouchPending = event.pointerType === "touch" && context.touchLongPressToDrag;
    if (!isTouchPending) {
      DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    }
    const nextDrag: KanbanColumnDragState = {
      columnId,
      columnTitle,
      fromIndex: columnIndex,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      target: event.currentTarget,
      isTouchPending,
      touchReady: !isTouchPending,
      active: false,
    };
    this.#columnDrag = nextDrag;
    this.#edgeScroll.begin(context.boardNode, context.isRtl);

    if (isTouchPending) {
      this.#touchTimer = setTimeout(() => {
        this.#touchTimer = null;
        if (this.#columnDrag === nextDrag) {
          nextDrag.touchReady = true;
          nextDrag.active = true;
          DomInteractionController.safeSetPointerCapture(nextDrag.target, nextDrag.pointerId);
          this.model.setColumnDragVisual(nextDrag.columnId, this.#columnDropIndex);
          context.onTactile?.("dragStart");
        }
      }, context.longPressDelayMs);
    }
  }

  handleColumnPointerMove(event: KanbanPointerEvent, context: KanbanDragContext): void {
    const drag = this.#columnDrag;
    if (drag === null) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const dist = Math.hypot(dx, dy);

    if (drag.isTouchPending && !drag.touchReady) {
      if (dist >= Math.max(4, context.activationDistancePx)) {
        this.clearTouchTimer();
        this.#columnDrag = null;
      }
      return;
    }

    if (!drag.active && dist < context.activationDistancePx) {
      return;
    }
    if (!drag.active) {
      drag.active = true;
      this.model.setColumnDragVisual(drag.columnId, this.#columnDropIndex);
      context.onTactile?.("dragStart");
    }
    this.#dragColumn(drag, event.clientX, context);
  }

  #dragColumn(drag: KanbanColumnDragState, clientX: number, context: KanbanDragContext): void {
    const dx = clientX - drag.startX + this.#edgeScroll.readDistance().x;
    const colNode = context.columnNodes.get(drag.columnId);
    applyDragStyle(colNode, `translate3d(${String(dx)}px, 0, 0)`, "none");
    this.#edgeScroll.follow({
      axis: "x",
      pointerPos: clientX,
      edgePx: context.autoScrollEdgePx,
      onScroll: () => {
        this.#dragColumn(drag, clientX, context);
      },
    });

    const nextIndex = this.#resolveColumnDropIndex(clientX, drag.fromIndex, context);
    if (this.#columnDropIndex !== nextIndex) {
      this.#columnDropIndex = nextIndex;
      this.model.setColumnDragVisual(drag.columnId, nextIndex);
      context.onTactile?.("dragMove");
    }
  }

  handleColumnPointerUp(event: KanbanPointerEvent, context: KanbanDragContext): void {
    const drag = this.#columnDrag;
    if (drag === null) {
      return;
    }
    const targetIndex = drag.active
      ? this.#resolveColumnDropIndex(event.clientX, drag.fromIndex, context)
      : drag.fromIndex;
    this.clearColumnDragState(context.columnNodes, context.reducedMotion, event);
    if (targetIndex !== drag.fromIndex && context.onMoveColumn !== undefined) {
      const columns = this.model.getColumns();
      context.onTactile?.("snap");
      this.model.setAnnouncement(
        `Moved column "${drag.columnTitle}" to position ${String(targetIndex + 1)} of ${String(columns.length)}`,
      );
      context.onMoveColumn(drag.columnId, targetIndex);
    }
  }

  handleColumnHeaderKeyDown(
    event: KanbanKeyEvent,
    columnId: string,
    columnTitle: string,
    columnIndex: number,
    context: KanbanDragContext,
  ): void {
    if (event.key === "Escape" && this.#columnDrag !== null) {
      event.preventDefault();
      event.stopPropagation();
      this.clearColumnDragState(context.columnNodes, context.reducedMotion);
      context.onTactile?.("selection");
      this.model.setAnnouncement("Column reorder cancelled");
      return;
    }
    if (context.onMoveColumn === undefined || event.altKey !== true) {
      return;
    }
    let delta: -1 | 1 | 0 = 0;
    if (event.key === "ArrowLeft") {
      delta = context.isRtl ? 1 : -1;
    } else if (event.key === "ArrowRight") {
      delta = context.isRtl ? -1 : 1;
    }
    if (delta === 0) {
      return;
    }
    // Also at the edge of the board, where the browser would leave the page.
    event.preventDefault();
    event.stopPropagation();
    const columns = this.model.getColumns();
    const targetIndex = columnIndex + delta;
    if (targetIndex < 0 || targetIndex >= columns.length) {
      return;
    }
    this.#pendingFocus = {
      kind: "column",
      id: columnId,
      part: "card",
      sourceColumns: columns,
      requestedAt: Date.now(),
    };
    context.onTactile?.("snap");
    this.model.setAnnouncement(
      `Moved column "${columnTitle}" to position ${String(targetIndex + 1)} of ${String(columns.length)}`,
    );
    context.onMoveColumn(columnId, targetIndex);
  }

  handleCardKeyDown(
    event: KanbanKeyEvent,
    card: KanbanCard,
    columnIndex: number,
    cardIndex: number,
    context: KanbanDragContext,
  ): void {
    if (event.key === "Escape" && this.#drag !== null) {
      event.preventDefault();
      event.stopPropagation();
      this.clearCardDragState(context.cardNodes, context.reducedMotion);
      context.onTactile?.("selection");
      this.model.setAnnouncement("Drag cancelled");
      return;
    }
    if (isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      this.moveCardByDelta(
        card,
        columnIndex,
        context.isRtl ? 1 : -1,
        "card",
        context.onMoveCard,
        context.onTactile,
      );
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      this.moveCardByDelta(
        card,
        columnIndex,
        context.isRtl ? -1 : 1,
        "card",
        context.onMoveCard,
        context.onTactile,
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      this.moveCardWithinColumn(
        card,
        columnIndex,
        cardIndex,
        -1,
        context.onMoveCard,
        context.onTactile,
      );
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      this.moveCardWithinColumn(
        card,
        columnIndex,
        cardIndex,
        1,
        context.onMoveCard,
        context.onTactile,
      );
    }
  }

  setHoveredCardId(id: string): void {
    this.model.setHoveredCardId(id);
  }

  clearHoveredCardId(id: string): void {
    this.model.clearHoveredCardId(id);
  }

  setFocusedCard(id: string, showRing: boolean): void {
    this.model.setFocusedCard(id, showRing);
  }

  clearFocusedCard(id: string): void {
    this.model.clearFocusedCard(id);
  }

  setHoveredBtnKey(key: string): void {
    this.model.setHoveredBtnKey(key);
  }

  clearHoveredBtnKey(key: string): void {
    this.model.clearHoveredBtnKey(key);
  }

  setFocusedBtn(cardId: string, key: string, showRing: boolean): void {
    this.model.setFocusedBtn(cardId, key, showRing);
  }

  clearFocusedBtnKey(key: string): void {
    this.model.clearFocusedBtnKey(key);
  }

  #resolveDropTarget(
    clientX: number,
    clientY: number,
    drag: KanbanDragState,
    context: KanbanDragContext,
  ): KanbanDropTarget | null {
    const columns = this.model.getColumns();
    for (const column of columns) {
      const colRect = readKanbanNodeRect(context.columnNodes.get(column.id));
      if (colRect === null) {
        continue;
      }
      if (clientX >= colRect.left && clientX <= colRect.right) {
        let slot = 0;
        for (const card of column.cards) {
          if (card.id === drag.card.id) {
            continue;
          }
          const cardRect = readKanbanNodeRect(context.cardNodes.get(card.id));
          if (cardRect !== null && (cardRect.top + cardRect.bottom) / 2 < clientY) {
            slot += 1;
          }
        }
        const isSameColumn = column.id === drag.fromColumnId;
        return {
          columnId: column.id,
          index: slot,
          beforeIndex: isSameColumn && slot >= drag.fromIndex ? slot + 1 : slot,
        };
      }
    }
    return null;
  }

  #resolveColumnDropIndex(clientX: number, fromIndex: number, context: KanbanDragContext): number {
    const columns = this.model.getColumns();
    let slot = 0;
    let measured = false;
    for (let index = 0; index < columns.length; index += 1) {
      const col = columns[index];
      if (col === undefined || index === fromIndex) {
        continue;
      }
      const rect = readKanbanNodeRect(context.columnNodes.get(col.id));
      if (rect === null) {
        continue;
      }
      measured = true;
      const midpoint = (rect.left + rect.right) / 2;
      if (context.isRtl ? midpoint > clientX : midpoint < clientX) {
        slot += 1;
      }
    }
    return measured ? slot : fromIndex;
  }

  protected override onUnmount(): void {
    this.clearTouchTimer();
    this.#edgeScroll.end();
    this.#drag = null;
    this.#dropTarget = null;
    this.#columnDrag = null;
    this.#columnDropIndex = null;
    this.#pendingFocus = null;
  }
}
