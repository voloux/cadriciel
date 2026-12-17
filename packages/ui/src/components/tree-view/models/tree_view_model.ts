import { BaseModel, DevDiagnosticsController, TreeModel } from "@voloux/ui/core";

import { indexTreeNodes } from "../utils/index_tree_nodes.js";

import type { IndexedTreeNodeMeta } from "../types/indexed_tree_node_meta.js";
import type { TreeViewDropPosition } from "../types/tree_view_drop_position.js";
import type { TreeViewDropTarget } from "../types/tree_view_drop_target.js";
import type { TreeViewModelOptions } from "../types/tree_view_model_options.js";
import type { TreeViewNode } from "../types/tree_view_node.js";
import type { TreeViewState } from "../types/tree_view_state.js";

export class TreeViewModel extends BaseModel<TreeViewState> {
  #nodes: readonly TreeViewNode[];
  #metaById: Map<string, IndexedTreeNodeMeta>;
  #controlledSelectedIds: readonly string[] | undefined;
  #uncontrolledSelectedIds: readonly string[] = [];
  #isSelectedControlled: boolean;
  #controlledExpandedIds: readonly string[] | undefined;
  #isExpandedControlled: boolean;
  #selectable: boolean;
  #multiple: boolean;
  #activeIdRaw: string | null = null;
  #lastSelectedId: string | null = null;
  #treeModel: TreeModel;

  constructor(options: TreeViewModelOptions) {
    const metaById = new Map<string, IndexedTreeNodeMeta>();
    indexTreeNodes(options.nodes, metaById);
    const initialExpanded = options.expandedIds ?? options.defaultExpandedIds;
    const treeModel = new TreeModel({ nodes: options.nodes, initialExpandedIds: initialExpanded });
    const visibleNodes = treeModel.getVisibleNodes();
    const expandedIds = treeModel.getState().expandedIds;
    const activeId = TreeViewModel.#resolveActiveId(null, visibleNodes, metaById);
    const initialSelected = options.selectedIds ?? options.defaultSelectedIds ?? [];

    super({
      expandedIds,
      visibleNodes,
      selectedIds: initialSelected,
      activeId,
      hoveredId: null,
      focusedId: null,
      draggingNodeId: null,
      dropTarget: null,
      announcement: "",
    });

    this.#nodes = options.nodes;
    this.#metaById = metaById;
    this.#controlledSelectedIds = options.selectedIds;
    this.#uncontrolledSelectedIds = options.defaultSelectedIds ?? [];
    this.#isSelectedControlled = options.selectedIds !== undefined;
    this.#controlledExpandedIds = options.expandedIds;
    this.#isExpandedControlled = options.expandedIds !== undefined;
    this.#selectable = options.selectable !== false;
    this.#multiple = options.multiple === true;
    this.#treeModel = treeModel;
  }

  static #resolveActiveId(
    rawActiveId: string | null,
    visibleNodes: ReadonlyArray<{ readonly id: string }>,
    metaMap: ReadonlyMap<string, IndexedTreeNodeMeta>,
  ): string | null {
    const visibleIds = new Set(visibleNodes.map((entry) => entry.id));
    let cursor = rawActiveId;
    while (cursor !== null) {
      if (visibleIds.has(cursor)) {
        return cursor;
      }
      cursor = metaMap.get(cursor)?.parentId ?? null;
    }
    return visibleNodes[0]?.id ?? null;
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

  getTreeModel(): TreeModel {
    return this.#treeModel;
  }

  getNodes(): readonly TreeViewNode[] {
    return this.#nodes;
  }

  getNodeMetaMap(): ReadonlyMap<string, IndexedTreeNodeMeta> {
    return this.#metaById;
  }

  getNodeMeta(nodeId: string): IndexedTreeNodeMeta | undefined {
    return this.#metaById.get(nodeId);
  }

  syncOptions(options: TreeViewModelOptions): void {
    const nodesChanged = options.nodes !== this.#nodes;
    const nextSelectedControlled = options.selectedIds !== undefined;
    const nextExpandedControlled = options.expandedIds !== undefined;
    DevDiagnosticsController.warnControlledSwitch(
      "TreeView",
      "selectedIds",
      this.#isSelectedControlled,
      nextSelectedControlled,
    );
    DevDiagnosticsController.warnControlledSwitch(
      "TreeView",
      "expandedIds",
      this.#isExpandedControlled,
      nextExpandedControlled,
    );
    this.#isSelectedControlled = nextSelectedControlled;
    this.#isExpandedControlled = nextExpandedControlled;
    const expandedChanged =
      options.expandedIds !== undefined &&
      !TreeViewModel.#sameStringArray(options.expandedIds, this.#treeModel.getState().expandedIds);
    this.#nodes = options.nodes;
    this.#controlledSelectedIds = options.selectedIds;
    this.#controlledExpandedIds = options.expandedIds;
    this.#selectable = options.selectable !== false;
    this.#multiple = options.multiple === true;

    if (nodesChanged || expandedChanged) {
      const nextMeta = new Map<string, IndexedTreeNodeMeta>();
      indexTreeNodes(options.nodes, nextMeta);
      this.#metaById = nextMeta;
      this.#treeModel = new TreeModel({
        nodes: options.nodes,
        initialExpandedIds: options.expandedIds ?? this.#treeModel.getState().expandedIds,
        initialActiveId: this.#activeIdRaw ?? undefined,
      });
    }

    const treeState = this.#treeModel.getState();
    const visibleNodes = treeState.visibleNodes;
    const expandedIds = treeState.expandedIds;
    const selectedIds = this.#controlledSelectedIds ?? this.#uncontrolledSelectedIds;
    const activeId = TreeViewModel.#resolveActiveId(
      this.#activeIdRaw,
      visibleNodes,
      this.#metaById,
    );

    this.syncStateSilent((prev) => {
      if (
        !nodesChanged &&
        TreeViewModel.#sameStringArray(prev.expandedIds, expandedIds) &&
        TreeViewModel.#sameStringArray(prev.selectedIds, selectedIds) &&
        prev.activeId === activeId
      ) {
        return prev;
      }
      return { ...prev, expandedIds, visibleNodes, selectedIds, activeId };
    });
  }

  setNodeExpanded(nodeId: string, expanded: boolean): readonly string[] | null {
    const isExpandedNow = this.getState().expandedIds.includes(nodeId);
    if (isExpandedNow === expanded) {
      return null;
    }
    const nextExpanded = expanded
      ? [...this.getState().expandedIds, nodeId]
      : this.getState().expandedIds.filter((id) => id !== nodeId);
    if (this.#controlledExpandedIds === undefined) {
      if (expanded) {
        this.#treeModel.expand(nodeId);
      } else {
        this.#treeModel.collapse(nodeId);
      }
      this.#commitTreeState();
    }
    return nextExpanded;
  }

  expandSiblingsOf(nodeId: string): readonly string[] | null {
    const meta = this.#metaById.get(nodeId);
    if (meta === undefined) {
      return null;
    }
    const current = new Set(this.getState().expandedIds);
    let changed = false;
    for (const siblingId of meta.siblingIds) {
      const sibling = this.#metaById.get(siblingId)?.node;
      if (
        sibling !== undefined &&
        sibling.disabled !== true &&
        sibling.children !== undefined &&
        sibling.children.length > 0 &&
        !current.has(siblingId)
      ) {
        current.add(siblingId);
        changed = true;
        if (this.#controlledExpandedIds === undefined) {
          this.#treeModel.expand(siblingId);
        }
      }
    }
    if (!changed) {
      return null;
    }
    if (this.#controlledExpandedIds === undefined) {
      this.#commitTreeState();
    }
    return [...current];
  }

  selectAllVisible(): readonly string[] | null {
    if (!this.#selectable || !this.#multiple) {
      return null;
    }
    const nextSelected: string[] = [];
    for (const entry of this.getState().visibleNodes) {
      if (this.#metaById.get(entry.id)?.node.disabled !== true) {
        nextSelected.push(entry.id);
      }
    }
    if (this.#controlledSelectedIds === undefined) {
      this.#uncontrolledSelectedIds = nextSelected;
      this.updateState((prev) => ({ ...prev, selectedIds: nextSelected }));
    }
    return nextSelected;
  }

  toggleNode(nodeId: string): readonly string[] | null {
    const target = this.#metaById.get(nodeId)?.node;
    if (target === undefined || target.disabled === true) {
      return null;
    }
    if (target.children === undefined || target.children.length === 0) {
      return null;
    }
    const isExpandedNow = this.getState().expandedIds.includes(nodeId);
    const nextExpanded = isExpandedNow
      ? this.getState().expandedIds.filter((id) => id !== nodeId)
      : [...this.getState().expandedIds, nodeId];
    if (this.#controlledExpandedIds === undefined) {
      this.#treeModel.toggle(nodeId);
      this.#commitTreeState();
    }
    return nextExpanded;
  }

  selectNode(nodeId: string, shiftKey = false): readonly string[] | null {
    if (!this.#selectable) {
      return null;
    }
    const target = this.#metaById.get(nodeId)?.node;
    if (target?.disabled === true) {
      return null;
    }

    const currentSelected = this.#controlledSelectedIds ?? this.#uncontrolledSelectedIds;
    const visibleNodes = this.getState().visibleNodes;
    let nextSelected: readonly string[];

    if (this.#multiple && shiftKey && this.#lastSelectedId !== null) {
      const visibleIds = visibleNodes.map((entry) => entry.id);
      const anchorIdx = visibleIds.indexOf(this.#lastSelectedId);
      const targetIdx = visibleIds.indexOf(nodeId);
      if (anchorIdx !== -1 && targetIdx !== -1) {
        const start = Math.min(anchorIdx, targetIdx);
        const end = Math.max(anchorIdx, targetIdx);
        const merged = new Set(currentSelected);
        for (let idx = start; idx <= end; idx += 1) {
          const rangeId = visibleIds[idx];
          if (rangeId !== undefined && this.#metaById.get(rangeId)?.node.disabled !== true) {
            merged.add(rangeId);
          }
        }
        nextSelected = [...merged];
      } else {
        nextSelected = currentSelected.includes(nodeId)
          ? currentSelected.filter((id) => id !== nodeId)
          : [...currentSelected, nodeId];
      }
    } else if (this.#multiple) {
      nextSelected = currentSelected.includes(nodeId)
        ? currentSelected.filter((id) => id !== nodeId)
        : [...currentSelected, nodeId];
    } else {
      nextSelected = [nodeId];
    }

    this.#lastSelectedId = nodeId;
    if (this.#controlledSelectedIds === undefined) {
      this.#uncontrolledSelectedIds = nextSelected;
      this.updateState((prev) => ({ ...prev, selectedIds: nextSelected }));
    }
    return nextSelected;
  }

  setActiveId(nodeId: string | null): void {
    this.#activeIdRaw = nodeId;
    const resolved = TreeViewModel.#resolveActiveId(
      nodeId,
      this.getState().visibleNodes,
      this.#metaById,
    );
    this.updateState((prev) =>
      prev.activeId === resolved ? prev : { ...prev, activeId: resolved },
    );
  }

  setHoveredId(nodeId: string | null): void {
    this.updateState((prev) => (prev.hoveredId === nodeId ? prev : { ...prev, hoveredId: nodeId }));
  }

  clearHoveredId(nodeId: string): void {
    this.updateState((prev) => (prev.hoveredId === nodeId ? { ...prev, hoveredId: null } : prev));
  }

  setFocusedId(nodeId: string | null): void {
    this.updateState((prev) => (prev.focusedId === nodeId ? prev : { ...prev, focusedId: nodeId }));
  }

  clearFocusedId(nodeId: string): void {
    this.updateState((prev) => (prev.focusedId === nodeId ? { ...prev, focusedId: null } : prev));
  }

  setDragVisual(draggingNodeId: string | null, dropTarget: TreeViewDropTarget | null): void {
    this.updateState((prev) => {
      const sameDrop =
        prev.dropTarget?.targetId === dropTarget?.targetId &&
        prev.dropTarget?.position === dropTarget?.position;
      if (prev.draggingNodeId === draggingNodeId && sameDrop) {
        return prev;
      }
      return { ...prev, draggingNodeId, dropTarget };
    });
  }

  announceMove(nodeId: string, targetId: string, position: TreeViewDropPosition): void {
    const movedLabel = this.#metaById.get(nodeId)?.node.label ?? nodeId;
    const targetLabel = this.#metaById.get(targetId)?.node.label ?? targetId;
    let relation = "into";
    if (position === "before") {
      relation = "before";
    } else if (position === "after") {
      relation = "after";
    }
    const nextAnnouncement = `Moved "${movedLabel}" ${relation} "${targetLabel}"`;
    this.updateState((prev) =>
      prev.announcement === nextAnnouncement ? prev : { ...prev, announcement: nextAnnouncement },
    );
  }

  #commitTreeState(): void {
    const treeState = this.#treeModel.getState();
    const visibleNodes = treeState.visibleNodes;
    const expandedIds = treeState.expandedIds;
    const activeId = TreeViewModel.#resolveActiveId(
      this.#activeIdRaw,
      visibleNodes,
      this.#metaById,
    );
    this.updateState((prev) => ({ ...prev, expandedIds, visibleNodes, activeId }));
  }
}
