import { BaseController, CollectionController, GesturePhysicsController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { isNestedInteractiveEvent } from "../../card/index.js";
import { SORTABLE_DRAG_SETTLE_TRANSITION } from "../constants/sortable_drag_settle_transition.js";
import { SORTABLE_PENDING_FOCUS_TTL_MS } from "../constants/sortable_pending_focus_ttl_ms.js";
import { SortableListModel } from "../models/sortable_list_model.js";
import { applySortableDragStyle } from "../utils/apply_sortable_drag_style.js";
import { applySortableEdgeScroll } from "../utils/apply_sortable_edge_scroll.js";
import { readSortableItemRect } from "../utils/read_sortable_item_rect.js";
import { reorderSortableItems } from "../utils/reorder_sortable_items.js";

import type { NodeBounds } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { SortableDragContext } from "../types/sortable_drag_context.js";
import type { SortableDragState } from "../types/sortable_drag_state.js";
import type { SortableItem } from "../types/sortable_item.js";
import type { SortableKeyEvent } from "../types/sortable_key_event.js";
import type { SortableListModelOptions } from "../types/sortable_list_model_options.js";
import type { SortableListState } from "../types/sortable_list_state.js";
import type { SortablePendingFocus } from "../types/sortable_pending_focus.js";
import type { SortablePointerEvent } from "../types/sortable_pointer_event.js";

export class SortableListController extends BaseController<SortableListState, SortableListModel> {
  readonly #collectionController: CollectionController<SortableItem>;
  #drag: SortableDragState | null = null;
  #dropIndex: number | null = null;
  #isGripPressed = false;
  #touchTimer: ReturnType<typeof setTimeout> | null = null;
  #pendingFocus: SortablePendingFocus | null = null;

  constructor(modelOrOptions: SortableListModel | SortableListModelOptions) {
    const model =
      modelOrOptions instanceof SortableListModel
        ? modelOrOptions
        : new SortableListModel(modelOrOptions);
    super(model);
    this.#collectionController = new CollectionController<SortableItem>(model.getCollectionModel());
  }

  getCollectionController(): CollectionController<SortableItem> {
    return this.#collectionController;
  }

  syncItems(items: readonly SortableItem[]): void {
    this.model.syncItems(items);
  }

  consumePendingFocus(
    items: readonly SortableItem[],
    itemNodes: ReadonlyMap<string, unknown>,
    buttonNodes: ReadonlyMap<string, unknown>,
  ): void {
    const pending = this.#pendingFocus;
    if (pending === null) {
      return;
    }
    if (Date.now() - pending.requestedAt > SORTABLE_PENDING_FOCUS_TTL_MS) {
      this.#pendingFocus = null;
      return;
    }
    if (pending.sourceItems === items) {
      return;
    }
    this.#pendingFocus = null;
    const index = items.findIndex((entry) => entry.id === pending.itemId);
    if (index === -1) {
      return;
    }
    const canUseButton =
      (pending.part === "prev" && index > 0) ||
      (pending.part === "next" && index < items.length - 1);
    DomInteractionController.focusDomElement(
      canUseButton
        ? buttonNodes.get(`${pending.part}-${pending.itemId}`)
        : itemNodes.get(pending.itemId),
    );
  }

  clearTouchTimer(): void {
    if (this.#touchTimer !== null) {
      clearTimeout(this.#touchTimer);
      this.#touchTimer = null;
    }
  }

  clearDrag(
    itemNodes: ReadonlyMap<string, unknown>,
    reducedMotion: boolean,
    event?: SortablePointerEvent,
  ): void {
    this.clearTouchTimer();
    const drag = this.#drag;
    try {
      DomInteractionController.safeReleasePointerCapture(
        event?.currentTarget ?? drag?.target,
        drag?.pointerId,
      );
    } finally {
      if (drag !== null) {
        const itemNode = itemNodes.get(drag.item.id);
        applySortableDragStyle(
          itemNode,
          "",
          reducedMotion ? "none" : SORTABLE_DRAG_SETTLE_TRANSITION,
        );
      }
      this.#drag = null;
      this.#dropIndex = null;
      this.model.setDragVisual(null, null);
    }
  }

  handleGlobalEscape(
    itemNodes: ReadonlyMap<string, unknown>,
    reducedMotion: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    this.clearDrag(itemNodes, reducedMotion);
    onTactile?.("selection");
    this.model.setAnnouncement("Reorder cancelled");
  }

  /** Items are dragged by their grip at once, as nobody scrolls the page from there. */
  handleGripPointerDown(): void {
    this.#isGripPressed = true;
  }

  handlePointerDown(
    event: SortablePointerEvent,
    index: number,
    item: SortableItem,
    context: SortableDragContext,
  ): void {
    const isGripPressed = this.#isGripPressed;
    this.#isGripPressed = false;
    if (
      !context.dndEnabled ||
      item.disabled === true ||
      event.button !== 0 ||
      isNestedInteractiveEvent(event)
    ) {
      return;
    }
    this.clearTouchTimer();
    const isTouchPending =
      event.pointerType === "touch" && context.touchLongPressToDrag && !isGripPressed;
    if (!isTouchPending) {
      DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    }
    const nextDrag: SortableDragState = {
      item,
      fromIndex: index,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      target: event.currentTarget,
      isTouchPending,
      touchReady: !isTouchPending,
      active: false,
    };
    this.#drag = nextDrag;

    if (isTouchPending) {
      this.#touchTimer = setTimeout(() => {
        this.#touchTimer = null;
        if (this.#drag === nextDrag) {
          nextDrag.touchReady = true;
          nextDrag.active = true;
          DomInteractionController.safeSetPointerCapture(nextDrag.target, nextDrag.pointerId);
          this.model.setDragVisual(nextDrag.item.id, this.#dropIndex);
          context.onTactile?.("dragStart");
        }
      }, context.longPressDelayMs);
    }
  }

  handlePointerMove(event: SortablePointerEvent, context: SortableDragContext): void {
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
      this.model.setDragVisual(drag.item.id, this.#dropIndex);
      context.onTactile?.("dragStart");
    }

    const itemNode = context.itemNodes.get(drag.item.id);
    const tilt = Math.max(-2, Math.min(2, (context.isHorizontal ? dy : dx) * 0.02));
    const dragTransform = context.reducedMotion
      ? `translate3d(${String(dx)}px, ${String(dy)}px, 0)`
      : `translate3d(${String(dx)}px, ${String(dy)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
    applySortableDragStyle(itemNode, dragTransform, "none");

    if (context.autoScrollEdgePx > 0) {
      const listRect = readSortableItemRect(context.listNode);
      if (listRect !== null) {
        const scrollDelta = GesturePhysicsController.computeEdgeAutoscroll({
          pointerPos: context.isHorizontal ? event.clientX : event.clientY,
          containerStart: context.isHorizontal ? listRect.left : listRect.top,
          containerEnd: context.isHorizontal ? listRect.right : listRect.bottom,
          edgePx: context.autoScrollEdgePx,
        });
        if (scrollDelta !== 0) {
          applySortableEdgeScroll(
            context.listNode,
            context.isHorizontal ? scrollDelta : 0,
            context.isHorizontal ? 0 : scrollDelta,
          );
        }
      }
    }

    const nextDropIndex = this.#resolveDropIndex(
      event.clientX,
      event.clientY,
      drag.fromIndex,
      context,
    );
    if (this.#dropIndex !== nextDropIndex) {
      this.#dropIndex = nextDropIndex;
      this.model.setDragVisual(drag.item.id, nextDropIndex);
      context.onTactile?.("dragMove");
    }
  }

  handlePointerUp(event: SortablePointerEvent, context: SortableDragContext): void {
    const drag = this.#drag;
    if (drag === null) {
      return;
    }
    const targetIndex = drag.active
      ? this.#resolveDropIndex(event.clientX, event.clientY, drag.fromIndex, context)
      : drag.fromIndex;
    this.clearDrag(context.itemNodes, context.reducedMotion, event);
    if (targetIndex !== drag.fromIndex) {
      const items = this.model.getItems();
      const nextItems = reorderSortableItems(items, drag.fromIndex, targetIndex);
      context.onTactile?.("snap");
      this.model.setAnnouncement(
        `Moved "${drag.item.label}" to position ${String(targetIndex + 1)} of ${String(items.length)}`,
      );
      context.onReorder(nextItems, drag.fromIndex, targetIndex);
    }
  }

  moveItem(
    fromIndex: number,
    delta: -1 | 1,
    item: SortableItem,
    focusPart: SortablePendingFocus["part"],
    onReorder: (items: readonly SortableItem[], fromIndex: number, toIndex: number) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    if (item.disabled === true) {
      return false;
    }
    const items = this.model.getItems();
    const toIndex = fromIndex + delta;
    if (toIndex < 0 || toIndex >= items.length) {
      return false;
    }
    this.#pendingFocus = {
      itemId: item.id,
      part: focusPart,
      sourceItems: items,
      requestedAt: Date.now(),
    };
    const nextItems = reorderSortableItems(items, fromIndex, toIndex);
    onTactile?.("snap");
    this.model.setAnnouncement(
      `Moved "${item.label}" to position ${String(toIndex + 1)} of ${String(items.length)}`,
    );
    onReorder(nextItems, fromIndex, toIndex);
    return true;
  }

  handleItemKeyDown(
    event: SortableKeyEvent,
    index: number,
    item: SortableItem,
    context: SortableDragContext,
  ): void {
    if (event.key === "Escape" && this.#drag !== null) {
      event.preventDefault();
      event.stopPropagation();
      this.handleGlobalEscape(context.itemNodes, context.reducedMotion, context.onTactile);
      return;
    }
    let prevKey = "ArrowUp";
    let nextKey = "ArrowDown";
    if (context.isHorizontal) {
      prevKey = context.isRtl ? "ArrowRight" : "ArrowLeft";
      nextKey = context.isRtl ? "ArrowLeft" : "ArrowRight";
    }
    if (event.key === prevKey) {
      event.preventDefault();
      event.stopPropagation();
      this.moveItem(index, -1, item, "item", context.onReorder, context.onTactile);
      return;
    }
    if (event.key === nextKey) {
      event.preventDefault();
      event.stopPropagation();
      this.moveItem(index, 1, item, "item", context.onReorder, context.onTactile);
    }
  }

  setHoveredItemId(id: string): void {
    this.model.setHoveredItemId(id);
  }

  clearHoveredItemId(id: string): void {
    this.model.clearHoveredItemId(id);
  }

  setFocusedItem(id: string, showRing: boolean): void {
    this.model.setFocusedItem(id, showRing);
  }

  clearFocusedItem(id: string): void {
    this.model.clearFocusedItem(id);
  }

  setHoveredBtnKey(key: string): void {
    this.model.setHoveredBtnKey(key);
  }

  clearHoveredBtnKey(key: string): void {
    this.model.clearHoveredBtnKey(key);
  }

  setFocusedBtn(itemId: string, key: string, showRing: boolean): void {
    this.model.setFocusedBtn(itemId, key, showRing);
  }

  clearFocusedBtnKey(key: string): void {
    this.model.clearFocusedBtnKey(key);
  }

  #resolveDropIndex(
    clientX: number,
    clientY: number,
    fromIndex: number,
    context: SortableDragContext,
  ): number {
    const rects = this.model
      .getItems()
      .filter((_entry, index) => index !== fromIndex)
      .map((entry) => readSortableItemRect(context.itemNodes.get(entry.id)))
      .filter((rect) => rect !== null);
    const [firstRect] = rects;
    if (firstRect === undefined) {
      return fromIndex;
    }
    if (!context.isHorizontal) {
      return rects.filter((rect) => (rect.top + rect.bottom) / 2 < clientY).length;
    }

    // A horizontal list goes on in further rows when it has no room. The closest one counts.
    const measureGap = (rect: NodeBounds): number =>
      Math.max(rect.top - clientY, clientY - rect.bottom, 0);
    const row = rects.reduce(
      (closest, rect) => (measureGap(rect) < measureGap(closest) ? rect : closest),
      firstRect,
    );
    return rects.filter((rect) => {
      if (rect.bottom <= row.top || rect.top >= row.bottom) {
        return rect.bottom <= row.top;
      }
      const midpoint = (rect.left + rect.right) / 2;
      return context.isRtl ? midpoint > clientX : midpoint < clientX;
    }).length;
  }

  protected override onUnmount(): void {
    this.clearTouchTimer();
    this.#drag = null;
    this.#dropIndex = null;
    this.#pendingFocus = null;
  }
}
