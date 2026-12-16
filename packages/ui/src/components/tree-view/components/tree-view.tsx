import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createTreeController } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TreeViewNode } from "../types/tree-view-node.js";
import type { TreeViewProps } from "../types/tree-view-props.js";

type TreeMoveKey = "ArrowDown" | "ArrowUp" | "ArrowRight" | "ArrowLeft" | "Home" | "End";
type TreeDropPosition = "before" | "inside" | "after";

interface TreeKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly shiftKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface TreePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly buttons?: number | undefined;
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

interface TreeClickEvent {
  readonly shiftKey?: boolean | undefined;
}

interface TreeDragState {
  readonly nodeId: string;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: TreePointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}

interface TreeDropTarget {
  readonly targetId: string;
  readonly position: TreeDropPosition;
}

const HOVER_EXPAND_DELAY_MS = 500;
const PENDING_FOCUS_TTL_MS = 1000;

interface TreePendingFocus {
  readonly id: string;
  readonly sourceNodes: readonly TreeViewNode[];
  readonly requestedAt: number;
}

function readTreeItemRect(
  node: unknown,
): { readonly top: number; readonly bottom: number; readonly height: number } | null {
  if (typeof node === "object" && node !== null && "getBoundingClientRect" in node) {
    const fn = node.getBoundingClientRect;
    if (typeof fn === "function") {
      const rect: unknown = fn.call(node);
      if (
        typeof rect === "object" &&
        rect !== null &&
        "top" in rect &&
        "bottom" in rect &&
        typeof rect.top === "number" &&
        typeof rect.bottom === "number"
      ) {
        return { top: rect.top, bottom: rect.bottom, height: rect.bottom - rect.top };
      }
    }
  }
  return null;
}

function isDescendantNode(
  ancestorId: string,
  candidateId: string,
  metaMap: ReadonlyMap<string, IndexedTreeNodeMeta>,
): boolean {
  let cursor = metaMap.get(candidateId)?.parentId ?? null;
  while (cursor !== null) {
    if (cursor === ancestorId) {
      return true;
    }
    cursor = metaMap.get(cursor)?.parentId ?? null;
  }
  return false;
}

function isTreeMoveKey(key: string): key is TreeMoveKey {
  return (
    key === "ArrowDown" ||
    key === "ArrowUp" ||
    key === "ArrowRight" ||
    key === "ArrowLeft" ||
    key === "Home" ||
    key === "End"
  );
}

interface IndexedTreeNodeMeta {
  readonly node: TreeViewNode;
  readonly parentId: string | null;
  readonly siblingIds: readonly string[];
  readonly siblingIndex: number;
  readonly setSize: number;
  readonly posInSet: number;
}

function indexTreeNodes(
  nodes: readonly TreeViewNode[],
  map: Map<string, IndexedTreeNodeMeta>,
  parentId: string | null = null,
): void {
  const setSize = nodes.length;
  const siblingIds = nodes.map((entry) => entry.id);
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node === undefined) {
      continue;
    }
    map.set(node.id, {
      node,
      parentId,
      siblingIds,
      siblingIndex: index,
      setSize,
      posInSet: index + 1,
    });
    if (node.children !== undefined && node.children.length > 0) {
      indexTreeNodes(node.children, map, node.id);
    }
  }
}

interface TreeBranchChildrenProps {
  readonly open: boolean;
  readonly animateLayout: boolean;
  readonly children: ReactNode;
}

function TreeBranchChildren(props: TreeBranchChildrenProps): ReactElement | null {
  const { open, animateLayout, children } = props;
  const collapsible = useCollapsible({ open, durationMs: animateLayout ? undefined : 0 });

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
      role="group"
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        pointerEvents: collapsible.isExpanded ? undefined : "none",
        transition: animateLayout
          ? "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : "none",
      }}
    >
      <Box style={{ overflow: "hidden", minHeight: 0 }}>
        <Box style={{ display: "flex", flexDirection: "column" }}>{children}</Box>
      </Box>
    </Box>
  );
}

export function TreeView(props: TreeViewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const isRtl = config.layout.direction === "rtl";
  const dndConfig = config.interaction.dragAndDrop;
  const isDraggable = props.draggable === true && dndConfig.enabled;
  const activationDistancePx = Math.max(0, dndConfig.activationDistancePx);
  const touchLongPressToDrag = dndConfig.touchLongPressToDrag;
  const longPressDelayMs = config.interaction.gestures.longPressDelayMs;

  const [activeIdState, setActiveIdState] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState<string>("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<TreeDropTarget | null>(null);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const [uncontrolledSelected, setUncontrolledSelected] = useState<readonly string[]>([]);
  const [expandedIds, setExpandedIds] = useState<readonly string[]>(
    () => props.defaultExpandedIds ?? [],
  );
  const itemRefs = useRef<Map<string, unknown>>(new Map());
  const dragRef = useRef<TreeDragState | null>(null);
  const dropTargetRef = useRef<TreeDropTarget | null>(null);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverExpandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSelectedIdRef = useRef<string | null>(null);
  const suppressClickRef = useRef(false);
  const pendingFocusRef = useRef<TreePendingFocus | null>(null);

  // A keyboard move re-inserts (or re-parents and remounts) the moved row, which drops DOM
  // focus. Give it back once the owner has applied the move and the row exists again (a
  // freshly expanded parent mounts its children one render later).
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending === null) {
      return;
    }
    if (Date.now() - pending.requestedAt > PENDING_FOCUS_TTL_MS) {
      pendingFocusRef.current = null;
      return;
    }
    if (pending.sourceNodes === props.nodes) {
      return;
    }
    const element = itemRefs.current.get(pending.id);
    if (element === undefined) {
      return;
    }
    pendingFocusRef.current = null;
    focusDomElement(element);
  });

  const clearDragTimers = useCallback((): void => {
    if (touchTimerRef.current !== null) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
    if (hoverExpandTimerRef.current !== null) {
      clearTimeout(hoverExpandTimerRef.current);
      hoverExpandTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => (): void => {
      clearDragTimers();
    },
    [clearDragTimers],
  );

  const visibleNodes = useMemo(
    () =>
      createTreeController({
        nodes: props.nodes,
        initialExpandedIds: expandedIds,
      }).getVisibleNodes(),
    [props.nodes, expandedIds],
  );

  const nodeMetaById = useMemo(() => {
    const map = new Map<string, IndexedTreeNodeMeta>();
    indexTreeNodes(props.nodes, map);
    return map;
  }, [props.nodes]);

  const isControlledSelection = props.selectedIds !== undefined;
  const selectedIds = props.selectedIds ?? uncontrolledSelected;
  const isSelectable = props.selectable !== false;
  const isMultiple = props.multiple === true;
  const showIndentGuides = props.showIndentGuides !== false;

  const { onMoveNode, onSelect } = props;

  const selectNode = useCallback(
    (nodeId: string, shiftKey = false): void => {
      if (!isSelectable) {
        return;
      }
      const target = nodeMetaById.get(nodeId)?.node;
      if (target?.disabled === true) {
        return;
      }
      let nextSelected: readonly string[];
      if (isMultiple && shiftKey && lastSelectedIdRef.current !== null) {
        const visibleIds = visibleNodes.map((entry) => entry.id);
        const anchorIdx = visibleIds.indexOf(lastSelectedIdRef.current);
        const targetIdx = visibleIds.indexOf(nodeId);
        if (anchorIdx !== -1 && targetIdx !== -1) {
          const start = Math.min(anchorIdx, targetIdx);
          const end = Math.max(anchorIdx, targetIdx);
          const merged = new Set(selectedIds);
          for (let idx = start; idx <= end; idx += 1) {
            const rangeId = visibleIds[idx];
            if (rangeId !== undefined && nodeMetaById.get(rangeId)?.node.disabled !== true) {
              merged.add(rangeId);
            }
          }
          nextSelected = [...merged];
        } else {
          nextSelected = selectedIds.includes(nodeId)
            ? selectedIds.filter((id) => id !== nodeId)
            : [...selectedIds, nodeId];
        }
      } else if (isMultiple) {
        nextSelected = selectedIds.includes(nodeId)
          ? selectedIds.filter((id) => id !== nodeId)
          : [...selectedIds, nodeId];
      } else {
        nextSelected = [nodeId];
      }

      lastSelectedIdRef.current = nodeId;
      if (!isControlledSelection) {
        setUncontrolledSelected(nextSelected);
      }
      tactile.trigger("selection");
      if (onSelect !== undefined) {
        onSelect(nextSelected, nodeId);
      }
    },
    [
      visibleNodes,
      isSelectable,
      nodeMetaById,
      isMultiple,
      selectedIds,
      isControlledSelection,
      tactile,
      onSelect,
    ],
  );

  const setNodeExpanded = useCallback((nodeId: string, expanded: boolean): void => {
    setExpandedIds((prev) => {
      const isExpandedNow = prev.includes(nodeId);
      if (isExpandedNow === expanded) {
        return prev;
      }
      return expanded ? [...prev, nodeId] : prev.filter((id) => id !== nodeId);
    });
  }, []);

  const toggleNode = useCallback(
    (nodeId: string): void => {
      const target = nodeMetaById.get(nodeId)?.node;
      if (target === undefined || target.disabled === true) {
        return;
      }
      if (target.children === undefined || target.children.length === 0) {
        return;
      }
      setNodeExpanded(nodeId, !expandedIds.includes(nodeId));
      tactile.trigger("selection");
    },
    [expandedIds, nodeMetaById, setNodeExpanded, tactile],
  );

  const clearDrag = useCallback(
    (event?: TreePointerEvent): void => {
      clearDragTimers();
      const drag = dragRef.current;
      try {
        safeReleasePointerCapture(event?.currentTarget ?? drag?.target, drag?.pointerId);
      } finally {
        dragRef.current = null;
        dropTargetRef.current = null;
        setDraggingNodeId(null);
        setDropTarget(null);
      }
    },
    [clearDragTimers],
  );

  useEffect(() => {
    if (draggingNodeId === null || typeof globalThis.addEventListener !== "function") {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        clearDrag();
        tactile.trigger("selection");
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [clearDrag, draggingNodeId, tactile]);

  const resolveTreeDropTarget = useCallback(
    (clientY: number, draggedId: string): TreeDropTarget | null => {
      for (const [candidateId, nodeEl] of itemRefs.current.entries()) {
        if (candidateId === draggedId || isDescendantNode(draggedId, candidateId, nodeMetaById)) {
          continue;
        }
        const rect = readTreeItemRect(nodeEl);
        if (rect === null || rect.height <= 0) {
          continue;
        }
        if (clientY >= rect.top && clientY <= rect.bottom) {
          const relativeY = (clientY - rect.top) / rect.height;
          let position: TreeDropPosition = "inside";
          if (relativeY < 0.25) {
            position = "before";
          } else if (relativeY > 0.75) {
            position = "after";
          }
          return { targetId: candidateId, position };
        }
      }
      return null;
    },
    [nodeMetaById],
  );

  const handleNodePointerDown = useCallback(
    (event: TreePointerEvent, nodeId: string, isDisabled: boolean): void => {
      if (!isDraggable || isDisabled || event.button !== 0) {
        return;
      }
      clearDragTimers();
      // The pointer is only captured once the drag activates: capturing on press would
      // retarget the click away from the expand toggle and turn every press into a drag.
      const isTouchPending = event.pointerType === "touch" && touchLongPressToDrag;
      const nextDrag: TreeDragState = {
        nodeId,
        startX: event.clientX,
        startY: event.clientY,
        pointerId: event.pointerId,
        target: event.currentTarget,
        isTouchPending,
        touchReady: !isTouchPending,
        active: false,
      };
      dragRef.current = nextDrag;

      if (isTouchPending) {
        touchTimerRef.current = setTimeout(() => {
          touchTimerRef.current = null;
          if (dragRef.current === nextDrag) {
            nextDrag.touchReady = true;
            nextDrag.active = true;
            safeSetPointerCapture(nextDrag.target, nextDrag.pointerId);
            setDraggingNodeId(nextDrag.nodeId);
            tactile.trigger("dragStart");
          }
        }, longPressDelayMs);
      }
    },
    [clearDragTimers, isDraggable, longPressDelayMs, tactile, touchLongPressToDrag],
  );

  const handleNodePointerMove = useCallback(
    (event: TreePointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      if (!drag.active && event.pointerType !== "touch" && event.buttons === 0) {
        // The button was released somewhere that never delivered pointerup to a row.
        clearDragTimers();
        dragRef.current = null;
        return;
      }
      const dist = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (drag.isTouchPending && !drag.touchReady) {
        if (dist >= Math.max(4, activationDistancePx)) {
          clearDragTimers();
          dragRef.current = null;
        }
        return;
      }
      if (!drag.active && dist < activationDistancePx) {
        return;
      }
      if (!drag.active) {
        drag.active = true;
        safeSetPointerCapture(drag.target, drag.pointerId);
        setDraggingNodeId(drag.nodeId);
        tactile.trigger("dragStart");
      }

      const nextDrop = resolveTreeDropTarget(event.clientY, drag.nodeId);
      const prevDrop = dropTargetRef.current;
      if (prevDrop?.targetId !== nextDrop?.targetId || prevDrop?.position !== nextDrop?.position) {
        if (hoverExpandTimerRef.current !== null) {
          clearTimeout(hoverExpandTimerRef.current);
          hoverExpandTimerRef.current = null;
        }
        dropTargetRef.current = nextDrop;
        setDropTarget(nextDrop);
        if (nextDrop !== null) {
          tactile.trigger("dragMove");
          if (nextDrop.position === "inside") {
            const targetNode = nodeMetaById.get(nextDrop.targetId)?.node;
            const hasChildren =
              targetNode?.children !== undefined && targetNode.children.length > 0;
            if (hasChildren && !expandedIds.includes(nextDrop.targetId)) {
              const expandTargetId = nextDrop.targetId;
              hoverExpandTimerRef.current = setTimeout(() => {
                hoverExpandTimerRef.current = null;
                setExpandedIds((prev) =>
                  prev.includes(expandTargetId) ? prev : [...prev, expandTargetId],
                );
              }, HOVER_EXPAND_DELAY_MS);
            }
          }
        }
      }
    },
    [
      activationDistancePx,
      clearDragTimers,
      expandedIds,
      nodeMetaById,
      resolveTreeDropTarget,
      tactile,
    ],
  );

  const announceMove = useCallback(
    (nodeId: string, targetId: string, position: TreeDropPosition): void => {
      const movedLabel = nodeMetaById.get(nodeId)?.node.label ?? nodeId;
      const targetLabel = nodeMetaById.get(targetId)?.node.label ?? targetId;
      let relation = "into";
      if (position === "before") {
        relation = "before";
      } else if (position === "after") {
        relation = "after";
      }
      setAnnouncement(`Moved "${movedLabel}" ${relation} "${targetLabel}"`);
    },
    [nodeMetaById],
  );

  const handleNodePointerUp = useCallback(
    (event: TreePointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const finalDrop = drag.active ? dropTargetRef.current : null;
      if (drag.active) {
        // The click that follows a drag gesture must not (de)select the dragged row.
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
      clearDrag(event);
      if (finalDrop !== null) {
        tactile.trigger("snap");
        announceMove(drag.nodeId, finalDrop.targetId, finalDrop.position);
        onMoveNode?.({
          nodeId: drag.nodeId,
          targetId: finalDrop.targetId,
          position: finalDrop.position,
        });
      }
    },
    [announceMove, clearDrag, onMoveNode, tactile],
  );

  const handleKeyDown = useCallback(
    (nodeId: string, event: TreeKeyEvent): void => {
      if (event.key === "Escape" && dragRef.current !== null) {
        event.preventDefault();
        event.stopPropagation();
        clearDrag();
        tactile.trigger("selection");
        return;
      }

      const meta = nodeMetaById.get(nodeId);
      const target = meta?.node;
      const isNodeDisabled = target?.disabled === true;

      if (
        props.draggable === true &&
        onMoveNode !== undefined &&
        !isNodeDisabled &&
        event.altKey === true &&
        meta !== undefined
      ) {
        const indentKey = isRtl ? "ArrowLeft" : "ArrowRight";
        const outdentKey = isRtl ? "ArrowRight" : "ArrowLeft";
        if (event.key === "ArrowUp" && meta.siblingIndex > 0) {
          const prevSiblingId = meta.siblingIds[meta.siblingIndex - 1];
          if (prevSiblingId !== undefined) {
            event.preventDefault();
            tactile.trigger("snap");
            pendingFocusRef.current = {
              id: nodeId,
              sourceNodes: props.nodes,
              requestedAt: Date.now(),
            };
            announceMove(nodeId, prevSiblingId, "before");
            onMoveNode({ nodeId, targetId: prevSiblingId, position: "before" });
            return;
          }
        } else if (event.key === "ArrowDown" && meta.siblingIndex < meta.siblingIds.length - 1) {
          const nextSiblingId = meta.siblingIds[meta.siblingIndex + 1];
          if (nextSiblingId !== undefined) {
            event.preventDefault();
            tactile.trigger("snap");
            pendingFocusRef.current = {
              id: nodeId,
              sourceNodes: props.nodes,
              requestedAt: Date.now(),
            };
            announceMove(nodeId, nextSiblingId, "after");
            onMoveNode({ nodeId, targetId: nextSiblingId, position: "after" });
            return;
          }
        } else if (event.key === indentKey && meta.siblingIndex > 0) {
          const prevSiblingId = meta.siblingIds[meta.siblingIndex - 1];
          if (prevSiblingId !== undefined) {
            event.preventDefault();
            tactile.trigger("snap");
            // Open the new parent so the indented row stays visible and focusable.
            setNodeExpanded(prevSiblingId, true);
            setActiveIdState(nodeId);
            pendingFocusRef.current = {
              id: nodeId,
              sourceNodes: props.nodes,
              requestedAt: Date.now(),
            };
            announceMove(nodeId, prevSiblingId, "inside");
            onMoveNode({ nodeId, targetId: prevSiblingId, position: "inside" });
            return;
          }
        } else if (event.key === outdentKey && meta.parentId !== null) {
          event.preventDefault();
          tactile.trigger("snap");
          pendingFocusRef.current = {
            id: nodeId,
            sourceNodes: props.nodes,
            requestedAt: Date.now(),
          };
          announceMove(nodeId, meta.parentId, "after");
          onMoveNode({ nodeId, targetId: meta.parentId, position: "after" });
          return;
        }
      }

      if (isTreeMoveKey(event.key)) {
        let mappedKey: TreeMoveKey = event.key;
        if (isRtl && event.key === "ArrowRight") {
          mappedKey = "ArrowLeft";
        } else if (isRtl && event.key === "ArrowLeft") {
          mappedKey = "ArrowRight";
        }
        if (isNodeDisabled && (mappedKey === "ArrowRight" || mappedKey === "ArrowLeft")) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        // Navigate from the row that received the key, not from a remembered cursor: focus
        // may have arrived by click or Tab, and expanding a branch must not reset it.
        const navigator = createTreeController({
          nodes: props.nodes,
          initialExpandedIds: expandedIds,
          initialActiveId: nodeId,
        });
        const nextActiveId = navigator.moveFocus(mappedKey);
        const expandedAfter =
          navigator.getVisibleNodes().find((entry) => entry.id === nodeId)?.expanded === true;
        setNodeExpanded(nodeId, expandedAfter);
        if (nextActiveId !== null) {
          setActiveIdState(nextActiveId);
          focusDomElement(itemRefs.current.get(nextActiveId));
        }
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (!isNodeDisabled) {
          selectNode(nodeId, event.shiftKey === true);
        }
      }
    },
    [
      announceMove,
      clearDrag,
      expandedIds,
      isRtl,
      nodeMetaById,
      onMoveNode,
      props.draggable,
      props.nodes,
      selectNode,
      setNodeExpanded,
      tactile,
    ],
  );

  // Roving tab stop: the last focused row, or its nearest visible ancestor once a parent
  // collapses over it, so the tree always keeps exactly one reachable tab stop.
  const activeId = useMemo((): string | null => {
    const visibleIds = new Set(visibleNodes.map((entry) => entry.id));
    let cursor = activeIdState;
    while (cursor !== null) {
      if (visibleIds.has(cursor)) {
        return cursor;
      }
      cursor = nodeMetaById.get(cursor)?.parentId ?? null;
    }
    return visibleNodes[0]?.id ?? null;
  }, [activeIdState, nodeMetaById, visibleNodes]);
  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const renderNodes = (nodes: readonly TreeViewNode[], depth: number): ReactElement[] =>
    nodes.map((node) => {
      const meta = nodeMetaById.get(node.id);
      const setSize = meta?.setSize ?? nodes.length;
      const posInSet = meta?.posInSet ?? 1;
      const hasChildren = node.children !== undefined && node.children.length > 0;
      const isExpanded = hasChildren && expandedSet.has(node.id);
      const isSelected = selectedIds.includes(node.id);
      const isActive = activeId === node.id;
      const isHovered = hoveredId === node.id && node.disabled !== true;
      const isFocused = focusedId === node.id;
      const isDisabled = node.disabled === true;
      const indentGuides: ReactElement[] = [];

      if (showIndentGuides && depth > 0) {
        for (let level = 0; level < depth; level += 1) {
          indentGuides.push(
            <Box
              ariaHidden
              key={`${node.id}-guide-${level}`}
              style={{
                width: 16,
                alignSelf: "stretch",
                minHeight: tokens.controlHeights.sm,
                borderWidth: 0,
                borderStyle: "solid",
                borderInlineStartWidth: 1,
                borderInlineStartColor:
                  isSelected || isHovered
                    ? schemeTokens.ramps.brand.step7
                    : schemeTokens.borderSubtle,
                transition: reducedMotion
                  ? undefined
                  : "border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                marginInlineStart: 8,
                boxSizing: "border-box",
              }}
            />,
          );
        }
      }

      let rowBg = "transparent";
      if (isSelected) {
        rowBg = schemeTokens.ramps.brand.step3;
      } else if (isHovered) {
        rowBg = schemeTokens.ramps.neutral.step2;
      }

      const isDraggingNode = draggingNodeId === node.id;
      const nodeDropPosition =
        dropTarget !== null && dropTarget.targetId === node.id ? dropTarget.position : null;

      let dropIndicatorStyle: PrimitiveStyle = {};
      if (nodeDropPosition === "before") {
        dropIndicatorStyle = {
          borderTopWidth: 2,
          borderTopStyle: "solid",
          borderTopColor: schemeTokens.ramps.brand.step9,
        };
      } else if (nodeDropPosition === "after") {
        dropIndicatorStyle = {
          borderBottomWidth: 2,
          borderBottomStyle: "solid",
          borderBottomColor: schemeTokens.ramps.brand.step9,
        };
      } else if (nodeDropPosition === "inside") {
        dropIndicatorStyle = {
          backgroundColor: schemeTokens.ramps.brand.step3,
          boxShadow: `inset 0 0 0 1.5px ${schemeTokens.ramps.brand.step9}`,
        };
      }

      let rowCursor: PrimitiveStyle["cursor"] = "pointer";
      if (isDisabled) {
        rowCursor = "not-allowed";
      } else if (isDraggingNode) {
        rowCursor = "grabbing";
      }

      return (
        <Box key={node.id} style={{ display: "flex", flexDirection: "column" }}>
          <Box
            ariaDisabled={isDisabled ? true : undefined}
            ariaExpanded={hasChildren ? isExpanded : undefined}
            ariaLevel={depth + 1}
            ariaPosInSet={posInSet}
            ariaSelected={isSelectable ? isSelected : undefined}
            ariaSetSize={setSize}
            onBlur={() => {
              setFocusedId((prev) => (prev === node.id ? null : prev));
            }}
            onClick={(event: TreeClickEvent) => {
              if (suppressClickRef.current) {
                suppressClickRef.current = false;
                return;
              }
              if (!isDisabled) {
                selectNode(node.id, event.shiftKey === true);
              }
            }}
            onFocus={() => {
              setActiveIdState(node.id);
              // Disabled rows stay focusable, so they need a visible focus indicator too.
              if (focusModality.shouldShowFocusRing()) {
                setFocusedId(node.id);
              }
            }}
            onKeyDown={(event) => {
              handleKeyDown(node.id, event);
            }}
            onLostPointerCapture={isDraggable ? clearDrag : undefined}
            onPointerCancel={isDraggable ? clearDrag : undefined}
            onPointerDown={
              isDraggable
                ? (event) => {
                    handleNodePointerDown(event, node.id, isDisabled);
                  }
                : undefined
            }
            onPointerEnter={() => {
              if (!isDisabled) {
                setHoveredId(node.id);
              }
            }}
            onPointerLeave={() => {
              setHoveredId((prev) => (prev === node.id ? null : prev));
            }}
            onPointerMove={isDraggable ? handleNodePointerMove : undefined}
            onPointerUp={isDraggable ? handleNodePointerUp : undefined}
            ref={(el) => {
              if (el === null) {
                itemRefs.current.delete(node.id);
              } else {
                itemRefs.current.set(node.id, el);
              }
            }}
            role="treeitem"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.spacing["1.5"] ?? 6,
              minHeight: tokens.controlHeights.sm,
              paddingInlineStart: showIndentGuides ? (tokens.spacing["1"] ?? 4) : depth * 20 + 8,
              paddingInlineEnd: tokens.spacing["2.5"] ?? 10,
              borderRadius: tokens.radii.md,
              backgroundColor: rowBg,
              boxShadow: isFocused ? focusRingShadow : undefined,
              color: isSelected ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
              opacity: isDisabled || isDraggingNode ? 0.5 : 1,
              cursor: rowCursor,
              outline: "none",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              boxSizing: "border-box",
              ...dropIndicatorStyle,
            }}
            tabIndex={isActive ? 0 : -1}
            testId={props.testId !== undefined ? `${props.testId}-item-${node.id}` : undefined}
          >
            {indentGuides}

            {hasChildren ? (
              <Box
                ariaHidden
                as="span"
                onClick={(event) => {
                  event.stopPropagation();
                  if (!isDisabled) {
                    toggleNode(node.id);
                  }
                }}
                style={{
                  width: 20,
                  height: 20,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-toggle-${node.id}` : undefined
                }
              >
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: (() => {
                      if (!isExpanded) {
                        return "rotate(0deg)";
                      }
                      return isRtl ? "rotate(-90deg)" : "rotate(90deg)";
                    })(),
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <Icon
                    color={schemeTokens.foregroundMuted}
                    name={isRtl ? "chevron-left" : "chevron-right"}
                    size={14}
                  />
                </Box>
              </Box>
            ) : (
              <Box ariaHidden style={{ width: 20, height: 20 }} />
            )}

            {node.icon !== undefined ? (
              <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
                {node.icon}
              </Box>
            ) : null}

            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                fontWeight: resolveFontWeight(
                  isSelected
                    ? config.typography.weights.semibold
                    : config.typography.weights.regular,
                ),
                color: isSelected ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
              }}
            >
              {node.label}
            </TextPrimitive>
          </Box>

          {node.children !== undefined && node.children.length > 0 ? (
            <TreeBranchChildren animateLayout={animateLayout} open={isExpanded}>
              {renderNodes(node.children, depth + 1)}
            </TreeBranchChildren>
          ) : null}
        </Box>
      );
    });

  return (
    <>
      <Box
        ariaLabel={props.ariaLabel ?? "Tree view"}
        id={props.id}
        ref={props.ref}
        role="tree"
        style={containerStyle}
        testId={props.testId}
      >
        {renderNodes(props.nodes, 0)}
      </Box>
      {props.draggable === true ? (
        <Box
          ariaLive="polite"
          role="status"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-live` : undefined}
        >
          <TextPrimitive as="span">{announcement}</TextPrimitive>
        </Box>
      ) : null}
    </>
  );
}
