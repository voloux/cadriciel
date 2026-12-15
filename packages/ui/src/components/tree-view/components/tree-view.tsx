import { useCallback, useMemo, useRef, useState } from "react";

import { createTreeController } from "@voloux/core";
import { useCollapsible, useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { TreeViewNode } from "../types/tree-view-node.js";
import type { TreeViewProps } from "../types/tree-view-props.js";

type TreeMoveKey = "ArrowDown" | "ArrowUp" | "ArrowRight" | "ArrowLeft" | "Home" | "End";

interface TreeKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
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

function focusElement(node: unknown): void {
  if (typeof node === "object" && node !== null && "focus" in node) {
    const candidate = node.focus;
    if (typeof candidate === "function") {
      candidate.call(node);
    }
  }
}

interface IndexedTreeNodeMeta {
  readonly node: TreeViewNode;
  readonly setSize: number;
  readonly posInSet: number;
}

function indexTreeNodes(
  nodes: readonly TreeViewNode[],
  map: Map<string, IndexedTreeNodeMeta>,
): void {
  const setSize = nodes.length;
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index];
    if (node === undefined) {
      continue;
    }
    map.set(node.id, { node, setSize, posInSet: index + 1 });
    if (node.children !== undefined && node.children.length > 0) {
      indexTreeNodes(node.children, map);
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
        <Box style={{ display: "flex", flexDirection: "column", gap: 2 }}>{children}</Box>
      </Box>
    </Box>
  );
}

export function TreeView(props: TreeViewProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;

  const [stateTick, setStateTick] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [uncontrolledSelected, setUncontrolledSelected] = useState<readonly string[]>([]);
  const [expandedIds, setExpandedIds] = useState<readonly string[]>(
    () => props.defaultExpandedIds ?? [],
  );
  const itemRefs = useRef<Map<string, unknown>>(new Map());

  const controller = useMemo(
    () => createTreeController({ nodes: props.nodes, initialExpandedIds: expandedIds }),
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

  const { onSelect } = props;

  const selectNode = useCallback(
    (nodeId: string): void => {
      if (!isSelectable) {
        return;
      }
      const target = nodeMetaById.get(nodeId)?.node;
      if (target?.disabled === true) {
        return;
      }
      let nextSelected: readonly string[];
      if (isMultiple) {
        nextSelected = selectedIds.includes(nodeId)
          ? selectedIds.filter((id) => id !== nodeId)
          : [...selectedIds, nodeId];
      } else {
        nextSelected = [nodeId];
      }

      if (!isControlledSelection) {
        setUncontrolledSelected(nextSelected);
      }
      haptics.trigger("selection");
      if (onSelect !== undefined) {
        onSelect(nextSelected, nodeId);
      }
    },
    [isSelectable, nodeMetaById, isMultiple, selectedIds, isControlledSelection, haptics, onSelect],
  );

  const syncExpandedIds = useCallback((): void => {
    const nextExpanded = controller
      .getVisibleNodes()
      .filter((entry) => entry.expanded)
      .map((entry) => entry.id);
    setExpandedIds((prev) => {
      if (
        prev.length === nextExpanded.length &&
        prev.every((id, idx) => id === nextExpanded[idx])
      ) {
        return prev;
      }
      return nextExpanded;
    });
  }, [controller]);

  const toggleNode = useCallback(
    (nodeId: string): void => {
      controller.toggle(nodeId);
      syncExpandedIds();
      haptics.trigger("selection");
      setStateTick((tick) => tick + 1);
    },
    [controller, syncExpandedIds, haptics],
  );

  const handleKeyDown = useCallback(
    (nodeId: string, event: TreeKeyEvent): void => {
      if (isTreeMoveKey(event.key)) {
        event.preventDefault();
        const nextActiveId = controller.moveFocus(event.key);
        syncExpandedIds();
        setStateTick((tick) => tick + 1);
        if (nextActiveId !== null) {
          focusElement(itemRefs.current.get(nextActiveId));
        }
        return;
      }

      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectNode(nodeId);
      }
    },
    [controller, syncExpandedIds, selectNode],
  );

  const activeId = stateTick >= 0 ? controller.getActiveId() : null;
  const expandedSet = useMemo(() => new Set(expandedIds), [expandedIds]);

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: 2,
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
                height: "100%",
                minHeight: 28,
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

      return (
        <Box key={node.id} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box
            ariaDisabled={isDisabled ? true : undefined}
            ariaExpanded={hasChildren ? isExpanded : undefined}
            ariaLevel={depth + 1}
            ariaPosInSet={posInSet}
            ariaSelected={isSelectable ? isSelected : undefined}
            ariaSetSize={setSize}
            onClick={() => {
              if (!isDisabled) {
                selectNode(node.id);
              }
            }}
            onKeyDown={(event) => {
              handleKeyDown(node.id, event);
            }}
            onPointerEnter={() => {
              if (!isDisabled) {
                setHoveredId(node.id);
              }
            }}
            onPointerLeave={() => {
              setHoveredId((prev) => (prev === node.id ? null : prev));
            }}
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
              color: isSelected ? schemeTokens.ramps.brand.step11 : schemeTokens.foreground,
              opacity: isDisabled ? 0.5 : 1,
              cursor: isDisabled ? "not-allowed" : "pointer",
              outline: "none",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              boxSizing: "border-box",
            }}
            tabIndex={isActive ? 0 : -1}
            testId={props.testId !== undefined ? `${props.testId}-item-${node.id}` : undefined}
          >
            {indentGuides}

            {hasChildren ? (
              <Box
                onClick={(event) => {
                  event.stopPropagation();
                }}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              >
                <PressablePrimitive
                  ariaLabel={isExpanded ? `Collapse ${node.label}` : `Expand ${node.label}`}
                  onPress={() => {
                    toggleNode(node.id);
                  }}
                  style={{
                    width: 20,
                    height: 20,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 0,
                    backgroundColor: "transparent",
                    padding: 0,
                  }}
                  testId={
                    props.testId !== undefined ? `${props.testId}-toggle-${node.id}` : undefined
                  }
                  type="button"
                >
                  <Box
                    ariaHidden
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)",
                      transition: reducedMotion
                        ? undefined
                        : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    <StructuralIcon
                      color={schemeTokens.foregroundMuted}
                      name="chevron-right"
                      size={14}
                    />
                  </Box>
                </PressablePrimitive>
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
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
  );
}
