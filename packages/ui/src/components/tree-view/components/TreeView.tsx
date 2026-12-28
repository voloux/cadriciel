import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import {
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  DomInteractionController,
  FontWeightStyleResolver,
  IconSlot,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { Spinner } from "../../spinner/index.js";
import { TreeViewController } from "../controllers/tree_view_controller.js";
import { TreeViewStyleResolver } from "../styles/tree_view_style_resolver.js";
import { mergeLoadedTreeNodes } from "../utils/merge_loaded_tree_nodes.js";
import { TreeBranchChildren } from "./TreeBranchChildren.js";

import type { ReactElement } from "react";

import type { TreeViewClickEvent } from "../types/tree_view_click_event.js";
import type { TreeViewNode } from "../types/tree_view_node.js";
import type { TreeViewProps } from "../types/tree_view_props.js";
import type { TreeViewState } from "../types/tree_view_state.js";

export function TreeView(props: TreeViewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { locale } = useVolouxMessages();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const isRtl = direction === "rtl";
  const dndConfig = config.interaction.dragAndDrop;
  const isDraggable = props.draggable === true && dndConfig.enabled;
  const activationDistancePx = Math.max(0, dndConfig.activationDistancePx);
  const touchLongPressToDrag = dndConfig.touchLongPressToDrag;
  const longPressDelayMs = config.interaction.gestures.longPressDelayMs;

  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const treeRootRef = useRef<unknown>(null);
  const itemRefs = useRef<Map<string, unknown>>(new Map());
  const focusedIdRef = useRef<string | null>(null);
  const prevVisibleIdsRef = useRef<readonly string[]>([]);
  const [loadedChildrenById, setLoadedChildrenById] = useState<
    ReadonlyMap<string, readonly TreeViewNode[]>
  >(() => new Map());
  const [loadingNodeIds, setLoadingNodeIds] = useState<readonly string[]>([]);

  const effectiveNodes = useMemo(
    () => mergeLoadedTreeNodes(props.nodes, loadedChildrenById),
    [loadedChildrenById, props.nodes],
  );

  const [state, controller] = useMvcController<TreeViewState, TreeViewController>(
    () =>
      new TreeViewController({
        nodes: effectiveNodes,
        selectedIds: props.selectedIds,
        defaultSelectedIds: props.defaultSelectedIds,
        selectable: props.selectable,
        multiple: props.multiple,
        expandedIds: props.expandedIds,
        defaultExpandedIds: props.defaultExpandedIds,
      }),
    (ctrl) => {
      ctrl.syncOptions({
        nodes: effectiveNodes,
        selectedIds: props.selectedIds,
        defaultSelectedIds: props.defaultSelectedIds,
        selectable: props.selectable,
        multiple: props.multiple,
        expandedIds: props.expandedIds,
        defaultExpandedIds: props.defaultExpandedIds,
      });
    },
  );

  const { onMoveNode, onSelect, onExpandedChange, onLoadChildren } = props;
  const toggleSize = TextScaleResolver.resolveRoom(tokens, 20);

  const requestLazyLoad = useCallback(
    (nodeId: string): void => {
      if (onLoadChildren === undefined || loadingNodeIds.includes(nodeId)) {
        return;
      }
      const targetNode = controller.getNodeMetaMap().get(nodeId)?.node;
      if (targetNode === undefined) {
        return;
      }
      setLoadingNodeIds((prev) => (prev.includes(nodeId) ? prev : [...prev, nodeId]));
      const run = async (): Promise<void> => {
        try {
          const children = await onLoadChildren(targetNode);
          setLoadedChildrenById((prev) => {
            const next = new Map(prev);
            next.set(nodeId, children);
            return next;
          });
          controller.expandNode(nodeId, onExpandedChange);
        } finally {
          setLoadingNodeIds((prev) => prev.filter((id) => id !== nodeId));
        }
      };
      void run();
    },
    [controller, loadingNodeIds, onExpandedChange, onLoadChildren],
  );

  useEffect(() => {
    controller.consumePendingFocus(effectiveNodes, itemRefs.current);
  });

  useEffect(() => {
    const nextIds = state.visibleNodes.map((entry) => entry.id);
    const prevIds = prevVisibleIdsRef.current;
    const focusedId = focusedIdRef.current;
    if (focusedId !== null && prevIds.includes(focusedId) && !nextIds.includes(focusedId)) {
      let fallbackId: string | undefined;
      if (state.activeId !== null && nextIds.includes(state.activeId)) {
        fallbackId = state.activeId;
      } else {
        const prevIdx = prevIds.indexOf(focusedId);
        const fallbackIdx = Math.min(prevIdx, nextIds.length - 1);
        fallbackId = fallbackIdx >= 0 ? nextIds[fallbackIdx] : undefined;
      }
      if (fallbackId !== undefined) {
        focusedIdRef.current = fallbackId;
        DomInteractionController.focusDomElement(itemRefs.current.get(fallbackId));
      } else {
        focusedIdRef.current = null;
        DomInteractionController.focusDomElement(treeRootRef.current);
      }
    }
    prevVisibleIdsRef.current = nextIds;
  }, [state.activeId, state.visibleNodes]);

  useEffect(() => {
    if (state.draggingNodeId === null || typeof globalThis.addEventListener !== "function") {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        controller.handleGlobalEscape(tactile.trigger);
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [controller, state.draggingNodeId, tactile.trigger]);

  const isSelectable = props.selectable !== false;
  const showIndentGuides = props.showIndentGuides !== false;
  const nodeMetaById = controller.getNodeMetaMap();
  const expandedSet = useMemo(() => new Set(state.expandedIds), [state.expandedIds]);
  const containerStyle = useMemo(
    () => TreeViewStyleResolver.resolveContainerStyle(props.style),
    [props.style],
  );
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const renderNodes = (nodes: readonly TreeViewNode[], depth: number): ReactElement[] =>
    nodes.map((node) => {
      const meta = nodeMetaById.get(node.id);
      const setSize = meta?.setSize ?? nodes.length;
      const posInSet = meta?.posInSet ?? 1;
      const hasLoadedChildren = node.children !== undefined && node.children.length > 0;
      const isLazyBranch = node.hasChildren === true && !hasLoadedChildren;
      const hasChildren = hasLoadedChildren || isLazyBranch;
      const isNodeLoading = loadingNodeIds.includes(node.id);
      const isExpanded = hasLoadedChildren && expandedSet.has(node.id);
      const isSelected = state.selectedIds.includes(node.id);
      const isActive = state.activeId === node.id;
      const isHovered = state.hoveredId === node.id && node.disabled !== true;
      const isFocused = state.focusedId === node.id;
      const isDisabled = node.disabled === true;
      const indentGuides: ReactElement[] = [];

      if (showIndentGuides && depth > 0) {
        for (let level = 0; level < depth; level += 1) {
          indentGuides.push(
            <Box
              ariaHidden
              key={`${node.id}-guide-${String(level)}`}
              style={{
                // The line runs through the middle of the arrow one level up.
                marginInlineStart: toggleSize / 2,
                width: toggleSize / 2 + 4,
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
                boxSizing: "border-box",
              }}
            />,
          );
        }
      }

      const rowBg = TreeViewStyleResolver.resolveRowBackground(isSelected, isHovered, schemeTokens);
      const canDragNode = isDraggable && !isDisabled;
      const isDraggingNode = state.draggingNodeId === node.id;
      const nodeDropPosition =
        state.dropTarget !== null && state.dropTarget.targetId === node.id
          ? state.dropTarget.position
          : null;
      const dropIndicatorStyle = TreeViewStyleResolver.resolveDropIndicatorStyle(
        nodeDropPosition,
        schemeTokens,
      );
      const rowCursor = TreeViewStyleResolver.resolveRowCursor(isDisabled, isDraggingNode);

      let chevronTransform = "rotate(0deg)";
      if (isExpanded) {
        chevronTransform = isRtl ? "rotate(-90deg)" : "rotate(90deg)";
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
            holdsTouch={canDragNode ? isDraggingNode : undefined}
            onBlur={() => {
              controller.handleBlur(node.id);
            }}
            onClick={(event: TreeViewClickEvent) => {
              controller.handleRowClick(
                node.id,
                isDisabled,
                event.shiftKey === true,
                onSelect,
                tactile.trigger,
              );
            }}
            onFocus={() => {
              focusedIdRef.current = node.id;
              controller.handleFocus(node.id, focusModality.shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              controller.handleKeyDown(node.id, event, {
                draggable: props.draggable === true,
                isRtl,
                itemNodes: itemRefs.current,
                locale,
                onSelect,
                onExpandedChange,
                onRequestLazyLoad: requestLazyLoad,
                onMoveNode,
                onTactile: tactile.trigger,
              });
            }}
            onLostPointerCapture={
              isDraggable
                ? (event) => {
                    controller.clearDrag(event);
                  }
                : undefined
            }
            onPointerCancel={
              isDraggable
                ? (event) => {
                    controller.clearDrag(event);
                  }
                : undefined
            }
            onPointerDown={
              isDraggable
                ? (event) => {
                    controller.handleNodePointerDown(event, node.id, isDisabled, {
                      isDraggable,
                      activationDistancePx,
                      touchLongPressToDrag,
                      longPressDelayMs,
                      itemNodes: itemRefs.current,
                      onExpandedChange,
                      onMoveNode,
                      onTactile: tactile.trigger,
                    });
                  }
                : undefined
            }
            onPointerEnter={() => {
              controller.handleHoverIn(node.id, isDisabled);
            }}
            onPointerLeave={() => {
              controller.handleHoverOut(node.id);
            }}
            onPointerMove={
              isDraggable
                ? (event) => {
                    controller.handleNodePointerMove(event, {
                      isDraggable,
                      activationDistancePx,
                      touchLongPressToDrag,
                      longPressDelayMs,
                      itemNodes: itemRefs.current,
                      onExpandedChange,
                      onMoveNode,
                      onTactile: tactile.trigger,
                    });
                  }
                : undefined
            }
            onPointerUp={
              isDraggable
                ? (event) => {
                    controller.handleNodePointerUp(event, {
                      isDraggable,
                      activationDistancePx,
                      touchLongPressToDrag,
                      longPressDelayMs,
                      itemNodes: itemRefs.current,
                      onExpandedChange,
                      onMoveNode,
                      onTactile: tactile.trigger,
                    });
                  }
                : undefined
            }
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
              paddingInlineStart: showIndentGuides
                ? (tokens.spacing["1"] ?? 4)
                : depth * (tokens.spacing["5"] ?? 20) + (tokens.spacing["2"] ?? 8),
              paddingInlineEnd: tokens.spacing["2.5"] ?? 10,
              borderRadius: tokens.radii.md,
              backgroundColor: rowBg,
              boxShadow: isFocused ? focusRingShadow : undefined,
              color: isSelected ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
              opacity: isDisabled || isDraggingNode ? config.interaction.disabledOpacity : 1,
              cursor: rowCursor,
              touchAction: canDragNode && !touchLongPressToDrag ? "none" : undefined,
              userSelect: canDragNode ? "none" : undefined,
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
                    if (isLazyBranch) {
                      requestLazyLoad(node.id);
                    } else {
                      controller.toggleNode(node.id, tactile.trigger, onExpandedChange);
                    }
                  }
                }}
                style={{
                  width: toggleSize,
                  height: toggleSize,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: isDisabled ? "not-allowed" : "pointer",
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-toggle-${node.id}` : undefined
                }
              >
                {isNodeLoading ? (
                  <Spinner size={TextScaleResolver.resolve(tokens, 12)} />
                ) : (
                  <Box
                    ariaHidden
                    as="span"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: chevronTransform,
                      transition: reducedMotion
                        ? undefined
                        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    <Icon
                      color={schemeTokens.foregroundMuted}
                      mirrorInRtl
                      name="chevron-right"
                      size="sm"
                    />
                  </Box>
                )}
              </Box>
            ) : (
              <Box ariaHidden style={{ width: toggleSize, height: toggleSize }} />
            )}

            {node.icon !== undefined ? (
              <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
                <IconSlot icon={node.icon} size="md" />
              </Box>
            ) : null}

            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(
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
        {renderNodes(effectiveNodes, 0)}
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
          <TextPrimitive as="span">{state.announcement}</TextPrimitive>
        </Box>
      ) : null}
    </>
  );
}
