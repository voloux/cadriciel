import {
  BaseController,
  TreeController,
  TypeaheadController,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { TREE_HOVER_EXPAND_DELAY_MS } from "../constants/tree_hover_expand_delay_ms.js";
import { TREE_PENDING_FOCUS_TTL_MS } from "../constants/tree_pending_focus_ttl_ms.js";
import { TreeViewModel } from "../models/tree_view_model.js";
import { isDescendantTreeNode } from "../utils/is_descendant_tree_node.js";
import { isTreeViewMoveKey } from "../utils/is_tree_view_move_key.js";
import { readTreeItemRect } from "../utils/read_tree_item_rect.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { IndexedTreeNodeMeta } from "../types/indexed_tree_node_meta.js";
import type { TreeViewDragContext } from "../types/tree_view_drag_context.js";
import type { TreeViewDragState } from "../types/tree_view_drag_state.js";
import type { TreeViewDropPosition } from "../types/tree_view_drop_position.js";
import type { TreeViewDropTarget } from "../types/tree_view_drop_target.js";
import type { TreeViewKeyEvent } from "../types/tree_view_key_event.js";
import type { TreeViewKeyboardContext } from "../types/tree_view_keyboard_context.js";
import type { TreeViewModelOptions } from "../types/tree_view_model_options.js";
import type { TreeViewMoveKey } from "../types/tree_view_move_key.js";
import type { TreeViewNode } from "../types/tree_view_node.js";
import type { TreeViewPendingFocus } from "../types/tree_view_pending_focus.js";
import type { TreeViewPointerEvent } from "../types/tree_view_pointer_event.js";
import type { TreeViewState } from "../types/tree_view_state.js";

export class TreeViewController extends BaseController<TreeViewState, TreeViewModel> {
  #treeController: TreeController;
  #typeahead: TypeaheadController | null = null;
  #typeaheadSignature = "";
  #drag: TreeViewDragState | null = null;
  #dropTarget: TreeViewDropTarget | null = null;
  #touchTimer: ReturnType<typeof setTimeout> | null = null;
  #hoverExpandTimer: ReturnType<typeof setTimeout> | null = null;
  #suppressClickTimer: ReturnType<typeof setTimeout> | null = null;
  #suppressClick = false;
  #pendingFocus: TreeViewPendingFocus | null = null;

  constructor(modelOrOptions: TreeViewModel | TreeViewModelOptions) {
    const model =
      modelOrOptions instanceof TreeViewModel ? modelOrOptions : new TreeViewModel(modelOrOptions);
    super(model);
    this.#treeController = new TreeController(model.getTreeModel());
  }

  getTreeController(): TreeController {
    return this.#treeController;
  }

  getNodeMetaMap(): ReadonlyMap<string, IndexedTreeNodeMeta> {
    return this.model.getNodeMetaMap();
  }

  syncOptions(options: TreeViewModelOptions): void {
    this.model.syncOptions(options);
    this.#treeController = new TreeController(this.model.getTreeModel());
  }

  consumePendingFocus(
    nodes: readonly TreeViewNode[],
    itemNodes: ReadonlyMap<string, unknown>,
  ): void {
    const pending = this.#pendingFocus;
    if (pending === null) {
      return;
    }
    if (Date.now() - pending.requestedAt > TREE_PENDING_FOCUS_TTL_MS) {
      this.#pendingFocus = null;
      return;
    }
    if (pending.sourceNodes === nodes) {
      return;
    }
    const element = itemNodes.get(pending.id);
    if (element === undefined) {
      return;
    }
    this.#pendingFocus = null;
    DomInteractionController.focusDomElement(element);
  }

  selectNode(
    nodeId: string,
    shiftKey: boolean,
    onSelect?: (nextSelectedIds: readonly string[], nodeId: string) => void,
    onTactile?: (event: HapticEvent) => void,
  ): readonly string[] | null {
    const nextSelected = this.model.selectNode(nodeId, shiftKey);
    if (nextSelected === null) {
      return null;
    }
    onTactile?.("selection");
    onSelect?.(nextSelected, nodeId);
    return nextSelected;
  }

  handleRowClick(
    nodeId: string,
    isDisabled: boolean,
    shiftKey: boolean,
    onSelect?: (nextSelectedIds: readonly string[], nodeId: string) => void,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (this.#suppressClick) {
      this.#suppressClick = false;
      return;
    }
    if (!isDisabled) {
      this.selectNode(nodeId, shiftKey, onSelect, onTactile);
    }
  }

  toggleNode(
    nodeId: string,
    onTactile?: (event: HapticEvent) => void,
    onExpandedChange?: (nextExpandedIds: readonly string[]) => void,
  ): boolean {
    const nextExpanded = this.model.toggleNode(nodeId);
    if (nextExpanded !== null) {
      onTactile?.("selection");
      onExpandedChange?.(nextExpanded);
      return true;
    }
    return false;
  }

  expandNode(
    nodeId: string,
    onExpandedChange?: (nextExpandedIds: readonly string[]) => void,
  ): void {
    const nextExpanded = this.model.setNodeExpanded(nodeId, true);
    if (nextExpanded !== null) {
      onExpandedChange?.(nextExpanded);
    }
  }

  handleFocus(nodeId: string, shouldShowFocusRing: boolean): void {
    this.model.setActiveId(nodeId);
    if (shouldShowFocusRing) {
      this.model.setFocusedId(nodeId);
    }
  }

  handleBlur(nodeId: string): void {
    this.model.clearFocusedId(nodeId);
  }

  handleHoverIn(nodeId: string, isDisabled: boolean): void {
    if (!isDisabled) {
      this.model.setHoveredId(nodeId);
    }
  }

  handleHoverOut(nodeId: string): void {
    this.model.clearHoveredId(nodeId);
  }

  clearDragTimers(): void {
    if (this.#touchTimer !== null) {
      clearTimeout(this.#touchTimer);
      this.#touchTimer = null;
    }
    if (this.#hoverExpandTimer !== null) {
      clearTimeout(this.#hoverExpandTimer);
      this.#hoverExpandTimer = null;
    }
  }

  clearDrag(event?: TreeViewPointerEvent): void {
    this.clearDragTimers();
    const drag = this.#drag;
    try {
      DomInteractionController.safeReleasePointerCapture(
        event?.currentTarget ?? drag?.target,
        drag?.pointerId,
      );
    } finally {
      this.#drag = null;
      this.#dropTarget = null;
      this.model.setDragVisual(null, null);
    }
  }

  handleGlobalEscape(onTactile?: (event: HapticEvent) => void): void {
    this.clearDrag();
    onTactile?.("selection");
  }

  handleNodePointerDown(
    event: TreeViewPointerEvent,
    nodeId: string,
    isDisabled: boolean,
    context: TreeViewDragContext,
  ): void {
    if (!context.isDraggable || isDisabled || event.button !== 0) {
      return;
    }
    this.clearDragTimers();
    const isTouchPending = event.pointerType === "touch" && context.touchLongPressToDrag;
    if (!isTouchPending && !DragOwnershipController.take(event, "vertical")) {
      return;
    }
    const nextDrag: TreeViewDragState = {
      nodeId,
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
          this.model.setDragVisual(nextDrag.nodeId, this.#dropTarget);
          context.onTactile?.("dragStart");
        }
      }, context.longPressDelayMs);
    }
  }

  handleNodePointerMove(event: TreeViewPointerEvent, context: TreeViewDragContext): void {
    const drag = this.#drag;
    if (drag === null) {
      return;
    }
    if (!drag.active && event.pointerType !== "touch" && event.buttons === 0) {
      this.clearDragTimers();
      this.#drag = null;
      return;
    }
    const dist = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    if (drag.isTouchPending && !drag.touchReady) {
      if (dist >= Math.max(4, context.activationDistancePx)) {
        this.clearDragTimers();
        this.#drag = null;
      }
      return;
    }
    if (!drag.active && dist < context.activationDistancePx) {
      return;
    }
    if (!drag.active) {
      drag.active = true;
      DomInteractionController.safeSetPointerCapture(drag.target, drag.pointerId);
      this.model.setDragVisual(drag.nodeId, this.#dropTarget);
      context.onTactile?.("dragStart");
    }

    const nextDrop = this.#resolveDropTarget(event.clientY, drag.nodeId, context.itemNodes);
    const prevDrop = this.#dropTarget;
    if (prevDrop?.targetId !== nextDrop?.targetId || prevDrop?.position !== nextDrop?.position) {
      if (this.#hoverExpandTimer !== null) {
        clearTimeout(this.#hoverExpandTimer);
        this.#hoverExpandTimer = null;
      }
      this.#dropTarget = nextDrop;
      this.model.setDragVisual(drag.nodeId, nextDrop);
      if (nextDrop !== null) {
        context.onTactile?.("dragMove");
        if (nextDrop.position === "inside") {
          const targetNode = this.model.getNodeMeta(nextDrop.targetId)?.node;
          const hasChildren = targetNode?.children !== undefined && targetNode.children.length > 0;
          if (hasChildren && !this.model.getState().expandedIds.includes(nextDrop.targetId)) {
            const expandTargetId = nextDrop.targetId;
            this.#hoverExpandTimer = setTimeout(() => {
              this.#hoverExpandTimer = null;
              this.expandNode(expandTargetId, context.onExpandedChange);
            }, TREE_HOVER_EXPAND_DELAY_MS);
          }
        }
      }
    }
  }

  handleNodePointerUp(event: TreeViewPointerEvent, context: TreeViewDragContext): void {
    const drag = this.#drag;
    if (drag === null) {
      return;
    }
    const finalDrop = drag.active ? this.#dropTarget : null;
    if (drag.active) {
      this.#suppressClick = true;
      if (this.#suppressClickTimer !== null) {
        clearTimeout(this.#suppressClickTimer);
      }
      this.#suppressClickTimer = setTimeout(() => {
        this.#suppressClickTimer = null;
        this.#suppressClick = false;
      }, 0);
    }
    this.clearDrag(event);
    if (finalDrop !== null) {
      context.onTactile?.("snap");
      this.model.announceMove(drag.nodeId, finalDrop.targetId, finalDrop.position);
      context.onMoveNode?.({
        nodeId: drag.nodeId,
        targetId: finalDrop.targetId,
        position: finalDrop.position,
      });
    }
  }

  handleKeyDown(nodeId: string, event: TreeViewKeyEvent, context: TreeViewKeyboardContext): void {
    if (event.key === "Escape" && this.#drag !== null) {
      event.preventDefault();
      event.stopPropagation();
      this.clearDrag();
      context.onTactile?.("selection");
      return;
    }

    const meta = this.model.getNodeMeta(nodeId);
    const target = meta?.node;
    const isNodeDisabled = target?.disabled === true;

    if (
      context.draggable &&
      context.onMoveNode !== undefined &&
      !isNodeDisabled &&
      event.altKey === true &&
      meta !== undefined
    ) {
      const indentKey = context.isRtl ? "ArrowLeft" : "ArrowRight";
      const outdentKey = context.isRtl ? "ArrowRight" : "ArrowLeft";
      if (event.key === "ArrowUp" && meta.siblingIndex > 0) {
        const prevSiblingId = meta.siblingIds[meta.siblingIndex - 1];
        if (prevSiblingId !== undefined) {
          event.preventDefault();
          context.onTactile?.("snap");
          this.#pendingFocus = {
            id: nodeId,
            sourceNodes: this.model.getNodes(),
            requestedAt: Date.now(),
          };
          this.model.announceMove(nodeId, prevSiblingId, "before");
          context.onMoveNode({ nodeId, targetId: prevSiblingId, position: "before" });
          return;
        }
      } else if (event.key === "ArrowDown" && meta.siblingIndex < meta.siblingIds.length - 1) {
        const nextSiblingId = meta.siblingIds[meta.siblingIndex + 1];
        if (nextSiblingId !== undefined) {
          event.preventDefault();
          context.onTactile?.("snap");
          this.#pendingFocus = {
            id: nodeId,
            sourceNodes: this.model.getNodes(),
            requestedAt: Date.now(),
          };
          this.model.announceMove(nodeId, nextSiblingId, "after");
          context.onMoveNode({ nodeId, targetId: nextSiblingId, position: "after" });
          return;
        }
      } else if (event.key === indentKey && meta.siblingIndex > 0) {
        const prevSiblingId = meta.siblingIds[meta.siblingIndex - 1];
        if (prevSiblingId !== undefined) {
          event.preventDefault();
          context.onTactile?.("snap");
          this.expandNode(prevSiblingId, context.onExpandedChange);
          this.model.setActiveId(nodeId);
          this.#pendingFocus = {
            id: nodeId,
            sourceNodes: this.model.getNodes(),
            requestedAt: Date.now(),
          };
          this.model.announceMove(nodeId, prevSiblingId, "inside");
          context.onMoveNode({ nodeId, targetId: prevSiblingId, position: "inside" });
          return;
        }
      } else if (event.key === outdentKey && meta.parentId !== null) {
        event.preventDefault();
        context.onTactile?.("snap");
        this.#pendingFocus = {
          id: nodeId,
          sourceNodes: this.model.getNodes(),
          requestedAt: Date.now(),
        };
        this.model.announceMove(nodeId, meta.parentId, "after");
        context.onMoveNode({ nodeId, targetId: meta.parentId, position: "after" });
        return;
      }
      if (event.key.startsWith("Arrow")) {
        // Where the node can move no further, the focus stays with it, and the browser on the page.
        event.preventDefault();
        return;
      }
    }

    if (event.key === "*" && !isNodeDisabled) {
      event.preventDefault();
      const nextExpanded = this.model.expandSiblingsOf(nodeId);
      if (nextExpanded !== null) {
        context.onExpandedChange?.(nextExpanded);
        context.onTactile?.("selection");
      }
      return;
    }

    if ((event.metaKey === true || event.ctrlKey === true) && event.key.toLowerCase() === "a") {
      const allSelected = this.model.selectAllVisible();
      if (allSelected !== null) {
        event.preventDefault();
        context.onSelect?.(allSelected, nodeId);
        context.onTactile?.("selection");
      }
      return;
    }

    if (isBrowserShortcut(event)) {
      return;
    }
    if (isTreeViewMoveKey(event.key)) {
      let mappedKey: TreeViewMoveKey = event.key;
      if (context.isRtl && event.key === "ArrowRight") {
        mappedKey = "ArrowLeft";
      } else if (context.isRtl && event.key === "ArrowLeft") {
        mappedKey = "ArrowRight";
      }
      if (isNodeDisabled && (mappedKey === "ArrowRight" || mappedKey === "ArrowLeft")) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      if (
        mappedKey === "ArrowRight" &&
        target?.hasChildren === true &&
        (target.children === undefined || target.children.length === 0)
      ) {
        context.onRequestLazyLoad?.(nodeId);
        return;
      }
      const navigator = new TreeController({
        nodes: this.model.getNodes(),
        initialExpandedIds: this.model.getState().expandedIds,
        initialActiveId: nodeId,
      });
      const nextActiveId = navigator.moveFocus(mappedKey);
      const expandedAfter =
        navigator.getVisibleNodes().find((entry) => entry.id === nodeId)?.expanded === true;
      const nextExpanded = this.model.setNodeExpanded(nodeId, expandedAfter);
      if (nextExpanded !== null) {
        context.onExpandedChange?.(nextExpanded);
      }
      if (nextActiveId !== null) {
        this.model.setActiveId(nextActiveId);
        DomInteractionController.focusDomElement(context.itemNodes.get(nextActiveId));
        if (event.shiftKey === true && (mappedKey === "ArrowUp" || mappedKey === "ArrowDown")) {
          this.selectNode(nextActiveId, true, context.onSelect, context.onTactile);
        }
      }
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!isNodeDisabled) {
        this.selectNode(nodeId, event.shiftKey === true, context.onSelect, context.onTactile);
      }
      return;
    }

    if (event.key.length === 1) {
      const visible = this.model.getState().visibleNodes;
      const entries = visible.map((entry) => ({
        id: entry.id,
        label: this.model.getNodeMeta(entry.id)?.node.label ?? entry.id,
        disabled: this.model.getNodeMeta(entry.id)?.node.disabled === true,
      }));
      const currentIdx = entries.findIndex((entry) => entry.id === nodeId);
      const labels = entries.map((entry) => entry.label);
      const signature = `${context.locale ?? ""}\u0000${labels.join("\u0001")}`;
      if (this.#typeahead === null || this.#typeaheadSignature !== signature) {
        this.#typeahead = new TypeaheadController({
          items: labels,
          timeoutMs: 550,
          activeIndex: currentIdx,
          locale: context.locale,
        });
        this.#typeaheadSignature = signature;
      }
      const matchIdx = this.#typeahead.pushChar(event.key, Date.now());
      if (matchIdx >= 0) {
        const matched = entries[matchIdx];
        if (matched !== undefined && !matched.disabled) {
          event.preventDefault();
          this.model.setActiveId(matched.id);
          DomInteractionController.focusDomElement(context.itemNodes.get(matched.id));
        }
      }
    }
  }

  #resolveDropTarget(
    clientY: number,
    draggedId: string,
    itemNodes: ReadonlyMap<string, unknown>,
  ): TreeViewDropTarget | null {
    const metaMap = this.model.getNodeMetaMap();
    for (const [candidateId, nodeEl] of itemNodes.entries()) {
      if (candidateId === draggedId || isDescendantTreeNode(draggedId, candidateId, metaMap)) {
        continue;
      }
      const rect = readTreeItemRect(nodeEl);
      if (rect === null || rect.height <= 0) {
        continue;
      }
      if (clientY >= rect.top && clientY <= rect.bottom) {
        const relativeY = (clientY - rect.top) / rect.height;
        let position: TreeViewDropPosition = "inside";
        if (relativeY < 0.25) {
          position = "before";
        } else if (relativeY > 0.75) {
          position = "after";
        }
        return { targetId: candidateId, position };
      }
    }
    return null;
  }

  protected override onUnmount(): void {
    this.clearDragTimers();
    if (this.#suppressClickTimer !== null) {
      clearTimeout(this.#suppressClickTimer);
      this.#suppressClickTimer = null;
    }
    this.#drag = null;
    this.#dropTarget = null;
    this.#pendingFocus = null;
  }
}
