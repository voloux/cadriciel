import { useCallback, useMemo, useRef, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { reorderSortableItems } from "../utils/reorder-sortable-items.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { SortableItem } from "../types/sortable-item.js";
import type { SortableListProps } from "../types/sortable-list-props.js";

interface SortableKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface SortablePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly button: number;
  readonly pointerId?: number | undefined;
  readonly currentTarget?:
    | {
        readonly setPointerCapture?: (pointerId: number) => void;
        readonly releasePointerCapture?: (pointerId: number) => void;
      }
    | undefined;
}

interface SortableDragState {
  readonly item: SortableItem;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  active: boolean;
}

function readItemRect(
  node: unknown,
): {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
} | null {
  if (typeof node === "object" && node !== null && "getBoundingClientRect" in node) {
    const fn = node.getBoundingClientRect;
    if (typeof fn === "function") {
      const rect: unknown = fn.call(node);
      if (
        typeof rect === "object" &&
        rect !== null &&
        "left" in rect &&
        "right" in rect &&
        "top" in rect &&
        "bottom" in rect &&
        typeof rect.left === "number" &&
        typeof rect.right === "number" &&
        typeof rect.top === "number" &&
        typeof rect.bottom === "number"
      ) {
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      }
    }
  }
  return null;
}

function applyDragStyle(node: unknown, transform: string, transition: string): void {
  if (typeof node === "object" && node !== null && "style" in node) {
    const styleObj: unknown = node.style;
    if (typeof styleObj === "object" && styleObj !== null) {
      Reflect.set(styleObj, "transform", transform);
      Reflect.set(styleObj, "transition", transition);
    }
  }
}

const DRAG_SETTLE_TRANSITION =
  "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";

export function SortableList(props: SortableListProps): ReactElement {
  const { items, onReorder, orientation = "vertical", ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [announcement, setAnnouncement] = useState<string>("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const dragRef = useRef<SortableDragState | null>(null);
  const dropIndexRef = useRef<number | null>(null);
  const itemRefs = useRef<Map<string, unknown>>(new Map());

  const isHorizontal = orientation === "horizontal";
  const fontFamily = config.typography.fontFamily.sans.join(", ");

  const resolveDropIndex = useCallback(
    (clientX: number, clientY: number, fallbackIndex: number): number => {
      for (let index = 0; index < items.length; index += 1) {
        const entry = items[index];
        if (entry === undefined) {
          continue;
        }
        const rect = readItemRect(itemRefs.current.get(entry.id));
        if (rect === null) {
          continue;
        }
        if (isHorizontal) {
          if (clientX < (rect.left + rect.right) / 2) {
            return index;
          }
        } else if (clientY < (rect.top + rect.bottom) / 2) {
          return index;
        }
      }
      return items.length > 0 ? items.length - 1 : fallbackIndex;
    },
    [items, isHorizontal],
  );

  const handlePointerDown = useCallback(
    (event: SortablePointerEvent, index: number, item: SortableItem): void => {
      if (item.disabled === true || event.button !== 0) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      dragRef.current = {
        item,
        fromIndex: index,
        startX: event.clientX,
        startY: event.clientY,
        pointerId: event.pointerId,
        active: false,
      };
    },
    [],
  );

  const handlePointerMove = useCallback(
    (event: SortablePointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.active && Math.hypot(dx, dy) < 5) {
        return;
      }
      if (!drag.active) {
        drag.active = true;
        setDraggingId(drag.item.id);
      }
      const itemNode = itemRefs.current.get(drag.item.id);
      const tilt = Math.max(-2, Math.min(2, (isHorizontal ? dy : dx) * 0.02));
      const dragTransform = reducedMotion
        ? `translate3d(${String(dx)}px, ${String(dy)}px, 0)`
        : `translate3d(${String(dx)}px, ${String(dy)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
      applyDragStyle(itemNode, dragTransform, "none");

      const nextDropIndex = resolveDropIndex(event.clientX, event.clientY, drag.fromIndex);
      if (dropIndexRef.current !== nextDropIndex) {
        dropIndexRef.current = nextDropIndex;
        setDropIndex(nextDropIndex);
      }
    },
    [isHorizontal, reducedMotion, resolveDropIndex],
  );

  const clearDrag = useCallback(
    (event: SortablePointerEvent): void => {
      const drag = dragRef.current;
      if (drag !== null) {
        if (drag.pointerId !== undefined) {
          event.currentTarget?.releasePointerCapture?.(drag.pointerId);
        }
        const itemNode = itemRefs.current.get(drag.item.id);
        applyDragStyle(itemNode, "", reducedMotion ? "none" : DRAG_SETTLE_TRANSITION);
      }
      dragRef.current = null;
      dropIndexRef.current = null;
      setDraggingId(null);
      setDropIndex(null);
    },
    [reducedMotion],
  );

  const handlePointerUp = useCallback(
    (event: SortablePointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const targetIndex = drag.active
        ? resolveDropIndex(event.clientX, event.clientY, drag.fromIndex)
        : drag.fromIndex;
      clearDrag(event);
      if (targetIndex !== drag.fromIndex) {
        const nextItems = reorderSortableItems(items, drag.fromIndex, targetIndex);
        haptics.trigger("selection");
        setAnnouncement(
          `Moved "${drag.item.label}" to position ${String(targetIndex + 1)} of ${String(items.length)}`,
        );
        onReorder(nextItems, drag.fromIndex, targetIndex);
      }
    },
    [clearDrag, haptics, items, onReorder, resolveDropIndex],
  );

  const moveItem = useCallback(
    (fromIndex: number, delta: -1 | 1, item: SortableItem): void => {
      if (item.disabled === true) {
        return;
      }
      const toIndex = fromIndex + delta;
      if (toIndex < 0 || toIndex >= items.length) {
        return;
      }
      const nextItems = reorderSortableItems(items, fromIndex, toIndex);
      haptics.trigger("selection");
      setAnnouncement(
        `Moved "${item.label}" to position ${String(toIndex + 1)} of ${String(items.length)}`,
      );
      onReorder(nextItems, fromIndex, toIndex);
    },
    [items, haptics, onReorder],
  );

  const handleItemKeyDown = useCallback(
    (event: SortableKeyEvent, index: number, item: SortableItem): void => {
      const prevKey = isHorizontal ? "ArrowLeft" : "ArrowUp";
      const nextKey = isHorizontal ? "ArrowRight" : "ArrowDown";
      if (event.key === prevKey) {
        event.preventDefault();
        event.stopPropagation();
        moveItem(index, -1, item);
        return;
      }
      if (event.key === nextKey) {
        event.preventDefault();
        event.stopPropagation();
        moveItem(index, 1, item);
      }
    },
    [isHorizontal, moveItem],
  );

  const listStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: isHorizontal ? "row" : "column",
      gap: tokens.spacing["2"] ?? 8,
      listStyle: "none",
      margin: 0,
      padding: 0,
      width: "100%",
      fontFamily,
      color: schemeTokens.foreground,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [isHorizontal, tokens.spacing, fontFamily, schemeTokens.foreground, style]);

  return (
    <Box
      ariaLabel={ariaLabel ?? "Sortable list"}
      as="ol"
      id={id}
      ref={ref}
      role="list"
      style={listStyle}
      testId={testId}
    >
      {items.map((item, index) => {
        const isDisabled = item.disabled === true;
        const canMovePrev = !isDisabled && index > 0;
        const canMoveNext = !isDisabled && index < items.length - 1;
        const isDragging = draggingId === item.id;
        const isDropTarget = dropIndex === index && draggingId !== null && !isDragging;
        const draggedIndex =
          draggingId !== null ? items.findIndex((entry) => entry.id === draggingId) : -1;
        let siblingShiftTransform: string | undefined;
        if (!isDragging && !reducedMotion && dropIndex !== null && draggedIndex !== -1) {
          if (draggedIndex < dropIndex && index > draggedIndex && index <= dropIndex) {
            siblingShiftTransform = isHorizontal ? "translateX(-6px)" : "translateY(-6px)";
          } else if (draggedIndex > dropIndex && index >= dropIndex && index < draggedIndex) {
            siblingShiftTransform = isHorizontal ? "translateX(6px)" : "translateY(6px)";
          }
        }

        return (
          <Box
            as="li"
            key={item.id}
            onKeyDown={(event) => {
              handleItemKeyDown(event, index, item);
            }}
            onPointerCancel={clearDrag}
            onPointerDown={(event) => {
              handlePointerDown(event, index, item);
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            ref={(el) => {
              if (el === null) {
                itemRefs.current.delete(item.id);
              } else {
                itemRefs.current.set(item.id, el);
              }
            }}
            style={{
              display: "block",
              flex: isHorizontal ? 1 : undefined,
              opacity: isDragging ? 0.92 : 1,
              position: isDragging ? "relative" : undefined,
              zIndex: isDragging ? 4 : undefined,
              transform: siblingShiftTransform,
              transition: isDragging || reducedMotion ? undefined : DRAG_SETTLE_TRANSITION,
              touchAction: "none",
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
          >
            <SurfaceFrame
              emphasis="outline"
              radius={tokens.radii.md}
              state={isDisabled ? "disabled" : "rest"}
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: tokens.spacing["3"] ?? 12,
                paddingInline: tokens.spacing["3"] ?? 12,
                paddingBlock: tokens.spacing["2.5"] ?? 10,
                boxSizing: "border-box",
                boxShadow: isDragging ? "0 10px 24px rgba(0, 0, 0, 0.14)" : undefined,
                transition: reducedMotion
                  ? undefined
                  : "border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                ...(isDropTarget
                  ? {
                      borderColor: schemeTokens.ramps.brand.step9,
                      backgroundColor: schemeTokens.ramps.brand.step2,
                    }
                  : {}),
              }}
              tier="raised"
              tone={isDropTarget ? "brand" : "neutral"}
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["2.5"] ?? 10,
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <Box
                  ariaHidden
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: schemeTokens.foregroundMuted,
                    cursor: isDisabled ? "not-allowed" : "grab",
                    flexShrink: 0,
                  }}
                  testId={testId !== undefined ? `${testId}-grip-${item.id}` : undefined}
                >
                  <StructuralIcon name="grip" size={16} />
                </Box>

                <Box style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily,
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${tokens.typography.sm.lineHeight}px`,
                      fontWeight: resolveFontWeight(config.typography.weights.medium),
                      color: schemeTokens.foreground,
                    }}
                  >
                    {item.label}
                  </TextPrimitive>

                  {item.description !== undefined ? (
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${tokens.typography.xs.lineHeight}px`,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {item.description}
                    </TextPrimitive>
                  ) : null}
                </Box>
              </Box>

              <Box
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <PressablePrimitive
                  ariaLabel={isHorizontal ? `Move ${item.label} left` : `Move ${item.label} up`}
                  disabled={!canMovePrev}
                  onPress={() => {
                    moveItem(index, -1, item);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 28,
                    height: 28,
                    padding: 0,
                    margin: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: schemeTokens.borderSubtle,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    opacity: canMovePrev ? 1 : 0.35,
                  }}
                  testId={testId !== undefined ? `${testId}-move-up-${item.id}` : undefined}
                  type="button"
                >
                  <StructuralIcon name={isHorizontal ? "chevron-left" : "chevron-up"} size={14} />
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel={isHorizontal ? `Move ${item.label} right` : `Move ${item.label} down`}
                  disabled={!canMoveNext}
                  onPress={() => {
                    moveItem(index, 1, item);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 28,
                    height: 28,
                    padding: 0,
                    margin: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 1,
                    borderStyle: "solid",
                    borderColor: schemeTokens.borderSubtle,
                    backgroundColor: "transparent",
                    color: schemeTokens.foregroundMuted,
                    opacity: canMoveNext ? 1 : 0.35,
                  }}
                  testId={testId !== undefined ? `${testId}-move-down-${item.id}` : undefined}
                  type="button"
                >
                  <StructuralIcon
                    name={isHorizontal ? "chevron-right" : "chevron-down"}
                    size={14}
                  />
                </PressablePrimitive>
              </Box>
            </SurfaceFrame>
          </Box>
        );
      })}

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
        testId={testId !== undefined ? `${testId}-live` : undefined}
      >
        <TextPrimitive as="span">{announcement}</TextPrimitive>
      </Box>
    </Box>
  );
}
