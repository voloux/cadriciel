import { useCallback, useMemo, useRef, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { KanbanBoardProps } from "../types/kanban-board-props.js";
import type { KanbanCard } from "../types/kanban-card.js";

interface KanbanKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface KanbanPointerEvent {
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

interface KanbanDragState {
  readonly card: KanbanCard;
  readonly fromColumnId: string;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  active: boolean;
}

interface KanbanDropTarget {
  readonly columnId: string;
  readonly index: number;
}

function readNodeRect(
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

export function KanbanBoard(props: KanbanBoardProps): ReactElement {
  const { columns, onMoveCard, ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [announcement, setAnnouncement] = useState<string>("");
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<KanbanDropTarget | null>(null);

  const dragRef = useRef<KanbanDragState | null>(null);
  const dropTargetRef = useRef<KanbanDropTarget | null>(null);
  const columnRefs = useRef<Map<string, unknown>>(new Map());
  const cardRefs = useRef<Map<string, unknown>>(new Map());

  const fontFamily = config.typography.fontFamily.sans.join(", ");

  const moveCardByDelta = useCallback(
    (card: KanbanCard, columnIndex: number, delta: -1 | 1): void => {
      const fromColumn = columns[columnIndex];
      const toColumn = columns[columnIndex + delta];
      if (fromColumn === undefined || toColumn === undefined) {
        return;
      }
      haptics.trigger("selection");
      setAnnouncement(`Moved "${card.title}" from ${fromColumn.title} to ${toColumn.title}`);
      if (onMoveCard !== undefined) {
        onMoveCard({
          cardId: card.id,
          fromColumnId: fromColumn.id,
          toColumnId: toColumn.id,
          toIndex: toColumn.cards.length,
        });
      }
    },
    [columns, haptics, onMoveCard],
  );

  const moveCardWithinColumn = useCallback(
    (card: KanbanCard, columnIndex: number, cardIndex: number, delta: -1 | 1): void => {
      const column = columns[columnIndex];
      if (column === undefined) {
        return;
      }
      const nextIndex = cardIndex + delta;
      if (nextIndex < 0 || nextIndex >= column.cards.length) {
        return;
      }
      haptics.trigger("selection");
      setAnnouncement(
        `Moved "${card.title}" to position ${String(nextIndex + 1)} in ${column.title}`,
      );
      if (onMoveCard !== undefined) {
        onMoveCard({
          cardId: card.id,
          fromColumnId: column.id,
          toColumnId: column.id,
          toIndex: nextIndex,
        });
      }
    },
    [columns, haptics, onMoveCard],
  );

  const resolveDropTarget = useCallback(
    (clientX: number, clientY: number): KanbanDropTarget | null => {
      for (const column of columns) {
        const colRect = readNodeRect(columnRefs.current.get(column.id));
        if (colRect === null) {
          continue;
        }
        if (clientX >= colRect.left && clientX <= colRect.right) {
          let targetIndex = column.cards.length;
          for (let index = 0; index < column.cards.length; index += 1) {
            const card = column.cards[index];
            if (card === undefined) {
              continue;
            }
            const cardRect = readNodeRect(cardRefs.current.get(card.id));
            if (cardRect !== null && clientY < (cardRect.top + cardRect.bottom) / 2) {
              targetIndex = index;
              break;
            }
          }
          return { columnId: column.id, index: targetIndex };
        }
      }
      return null;
    },
    [columns],
  );

  const handleCardPointerDown = useCallback(
    (event: KanbanPointerEvent, card: KanbanCard, columnId: string, cardIndex: number): void => {
      if (event.button !== 0) {
        return;
      }
      if (event.pointerId !== undefined) {
        event.currentTarget?.setPointerCapture?.(event.pointerId);
      }
      dragRef.current = {
        card,
        fromColumnId: columnId,
        fromIndex: cardIndex,
        startX: event.clientX,
        startY: event.clientY,
        pointerId: event.pointerId,
        active: false,
      };
    },
    [],
  );

  const handleCardPointerMove = useCallback(
    (event: KanbanPointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.active && Math.hypot(dx, dy) < 6) {
        return;
      }
      if (!drag.active) {
        drag.active = true;
        setDraggingCardId(drag.card.id);
      }
      const cardNode = cardRefs.current.get(drag.card.id);
      const tilt = Math.max(-3, Math.min(3, dx * 0.03));
      const dragTransform = reducedMotion
        ? `translate3d(${String(dx)}px, ${String(dy)}px, 0)`
        : `translate3d(${String(dx)}px, ${String(dy)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
      applyDragStyle(cardNode, dragTransform, "none");

      const nextTarget = resolveDropTarget(event.clientX, event.clientY);
      const prevTarget = dropTargetRef.current;
      if (
        prevTarget?.columnId !== nextTarget?.columnId ||
        prevTarget?.index !== nextTarget?.index
      ) {
        dropTargetRef.current = nextTarget;
        setDropTarget(nextTarget);
      }
    },
    [reducedMotion, resolveDropTarget],
  );

  const clearDragState = useCallback(
    (event: KanbanPointerEvent): void => {
      const drag = dragRef.current;
      if (drag !== null) {
        if (drag.pointerId !== undefined) {
          event.currentTarget?.releasePointerCapture?.(drag.pointerId);
        }
        const cardNode = cardRefs.current.get(drag.card.id);
        applyDragStyle(cardNode, "", reducedMotion ? "none" : DRAG_SETTLE_TRANSITION);
      }
      dragRef.current = null;
      dropTargetRef.current = null;
      setDraggingCardId(null);
      setDropTarget(null);
    },
    [reducedMotion],
  );

  const handleCardPointerUp = useCallback(
    (event: KanbanPointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const target = drag.active ? resolveDropTarget(event.clientX, event.clientY) : null;
      clearDragState(event);
      if (
        target !== null &&
        (target.columnId !== drag.fromColumnId || target.index !== drag.fromIndex)
      ) {
        haptics.trigger("selection");
        setAnnouncement(`Moved "${drag.card.title}"`);
        if (onMoveCard !== undefined) {
          onMoveCard({
            cardId: drag.card.id,
            fromColumnId: drag.fromColumnId,
            toColumnId: target.columnId,
            toIndex: target.index,
          });
        }
      }
    },
    [clearDragState, haptics, onMoveCard, resolveDropTarget],
  );

  const handleCardKeyDown = useCallback(
    (event: KanbanKeyEvent, card: KanbanCard, columnIndex: number, cardIndex: number): void => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        moveCardByDelta(card, columnIndex, -1);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        moveCardByDelta(card, columnIndex, 1);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        moveCardWithinColumn(card, columnIndex, cardIndex, -1);
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        moveCardWithinColumn(card, columnIndex, cardIndex, 1);
      }
    },
    [moveCardByDelta, moveCardWithinColumn],
  );

  const boardStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: tokens.spacing["4"] ?? 16,
      overflowX: "auto",
      width: "100%",
      fontFamily,
      color: schemeTokens.foreground,
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, fontFamily, schemeTokens.foreground, style]);

  return (
    <Box
      ariaLabel={ariaLabel ?? "Kanban board"}
      as="section"
      id={id}
      ref={ref}
      role="region"
      style={boardStyle}
      testId={testId}
    >
      {columns.map((column, columnIndex) => {
        const isOverWip = column.wipLimit !== undefined && column.cards.length > column.wipLimit;
        const canMoveLeft = columnIndex > 0;
        const canMoveRight = columnIndex < columns.length - 1;
        const countLabel =
          column.wipLimit !== undefined
            ? `${String(column.cards.length)}/${String(column.wipLimit)}`
            : String(column.cards.length);

        const isColumnDropTarget = dropTarget !== null && dropTarget.columnId === column.id;

        return (
          <SurfaceFrame
            emphasis="outline"
            key={column.id}
            radius={tokens.radii.lg}
            ref={(el) => {
              if (el === null) {
                columnRefs.current.delete(column.id);
              } else {
                columnRefs.current.set(column.id, el);
              }
            }}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["3"] ?? 12,
              minWidth: 260,
              flexGrow: 1,
              flexShrink: 0,
              padding: tokens.spacing["3"] ?? 12,
              boxSizing: "border-box",
              backgroundColor: isColumnDropTarget
                ? schemeTokens.ramps.brand.step2
                : schemeTokens.ramps.neutral.step2,
              ...(isColumnDropTarget
                ? {
                    borderColor: schemeTokens.ramps.brand.step8,
                    boxShadow: `0 0 0 2px ${schemeTokens.ramps.brand.step7}, 0 0 14px ${schemeTokens.ramps.brand.step5}`,
                  }
                : {}),
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testID={testId !== undefined ? `${testId}-column-${column.id}` : undefined}
            tier="base"
            tone={isColumnDropTarget ? "brand" : "neutral"}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: tokens.spacing["2"] ?? 8,
              }}
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["2"] ?? 8,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${tokens.typography.sm.lineHeight}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {column.title}
                </TextPrimitive>

                <SurfaceFrame
                  as="span"
                  emphasis="soft"
                  key={`${column.id}-count-${countLabel}`}
                  radius={tokens.radii.full}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    paddingInline: 8,
                    height: 20,
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                    animation: reducedMotion
                      ? undefined
                      : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                  tier="base"
                  tone={isOverWip ? "warning" : "neutral"}
                >
                  <TextPrimitive as="span">{countLabel}</TextPrimitive>
                </SurfaceFrame>
              </Box>

              {isOverWip ? (
                <SurfaceFrame
                  as="span"
                  emphasis="soft"
                  radius={tokens.radii.full}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                    paddingInline: 8,
                    height: 20,
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  }}
                  testID={testId !== undefined ? `${testId}-wip-warning-${column.id}` : undefined}
                  tier="base"
                  tone="warning"
                >
                  <StructuralIcon name="alert-triangle" size={12} />
                  <TextPrimitive as="span">WIP limit</TextPrimitive>
                </SurfaceFrame>
              ) : null}
            </Box>

            <Box
              ariaLabel={`${column.title} cards`}
              as="ul"
              role="list"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["2"] ?? 8,
                listStyle: "none",
                margin: 0,
                padding: 0,
              }}
            >
              {column.cards.map((card, cardIndex) => {
                const isDragging = draggingCardId === card.id;
                const isDropBefore =
                  dropTarget !== null &&
                  dropTarget.columnId === column.id &&
                  dropTarget.index === cardIndex &&
                  draggingCardId !== card.id;
                const shouldShiftSibling =
                  !isDragging &&
                  !reducedMotion &&
                  dropTarget !== null &&
                  dropTarget.columnId === column.id &&
                  cardIndex >= dropTarget.index;

                return (
                  <Box
                    as="li"
                    key={card.id}
                    onKeyDown={(event) => {
                      handleCardKeyDown(event, card, columnIndex, cardIndex);
                    }}
                    onPointerCancel={clearDragState}
                    onPointerDown={(event) => {
                      handleCardPointerDown(event, card, column.id, cardIndex);
                    }}
                    onPointerMove={handleCardPointerMove}
                    onPointerUp={handleCardPointerUp}
                    ref={(el) => {
                      if (el === null) {
                        cardRefs.current.delete(card.id);
                      } else {
                        cardRefs.current.set(card.id, el);
                      }
                    }}
                    style={{
                      display: "block",
                      opacity: isDragging ? 0.92 : 1,
                      cursor: isDragging ? "grabbing" : "grab",
                      touchAction: "none",
                      position: isDragging ? "relative" : undefined,
                      zIndex: isDragging ? 5 : undefined,
                      transform: shouldShiftSibling ? "translateY(6px)" : undefined,
                      transition: isDragging || reducedMotion ? undefined : DRAG_SETTLE_TRANSITION,
                      ...(isDropBefore
                        ? {
                            borderTopWidth: 2,
                            borderTopColor: schemeTokens.ramps.brand.step9,
                            borderStyle: "solid",
                            paddingTop: 4,
                          }
                        : {}),
                    }}
                    tabIndex={0}
                    testId={testId !== undefined ? `${testId}-card-${card.id}` : undefined}
                  >
                    <SurfaceFrame
                      emphasis="outline"
                      radius={tokens.radii.md}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["1.5"] ?? 6,
                        padding: tokens.spacing["3"] ?? 12,
                        boxSizing: "border-box",
                        boxShadow: isDragging ? "0 12px 28px rgba(0, 0, 0, 0.18)" : undefined,
                        transition: reducedMotion
                          ? undefined
                          : "box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                      }}
                      tier="raised"
                      tone="neutral"
                    >
                      <Box
                        style={{
                          display: "flex",
                          flexDirection: "row",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: tokens.spacing["2"] ?? 8,
                        }}
                      >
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
                          {card.title}
                        </TextPrimitive>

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
                            ariaLabel={`Move ${card.title} left`}
                            disabled={!canMoveLeft}
                            onPress={() => {
                              moveCardByDelta(card, columnIndex, -1);
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: 24,
                              height: 24,
                              padding: 0,
                              margin: 0,
                              borderRadius: tokens.radii.sm,
                              borderWidth: 1,
                              borderStyle: "solid",
                              borderColor: schemeTokens.borderSubtle,
                              backgroundColor: "transparent",
                              color: schemeTokens.foregroundMuted,
                              opacity: canMoveLeft ? 1 : 0.35,
                            }}
                            testId={
                              testId !== undefined ? `${testId}-move-left-${card.id}` : undefined
                            }
                            type="button"
                          >
                            <StructuralIcon name="chevron-left" size={14} />
                          </PressablePrimitive>

                          <PressablePrimitive
                            ariaLabel={`Move ${card.title} right`}
                            disabled={!canMoveRight}
                            onPress={() => {
                              moveCardByDelta(card, columnIndex, 1);
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: 24,
                              height: 24,
                              padding: 0,
                              margin: 0,
                              borderRadius: tokens.radii.sm,
                              borderWidth: 1,
                              borderStyle: "solid",
                              borderColor: schemeTokens.borderSubtle,
                              backgroundColor: "transparent",
                              color: schemeTokens.foregroundMuted,
                              opacity: canMoveRight ? 1 : 0.35,
                            }}
                            testId={
                              testId !== undefined ? `${testId}-move-right-${card.id}` : undefined
                            }
                            type="button"
                          >
                            <StructuralIcon name="chevron-right" size={14} />
                          </PressablePrimitive>
                        </Box>
                      </Box>

                      {card.description !== undefined ? (
                        <TextPrimitive
                          as="p"
                          style={{
                            margin: 0,
                            fontFamily,
                            fontSize: tokens.typography.xs.fontSize,
                            lineHeight: `${tokens.typography.xs.lineHeight}px`,
                            color: schemeTokens.foregroundMuted,
                          }}
                        >
                          {card.description}
                        </TextPrimitive>
                      ) : null}

                      {card.tag !== undefined ? (
                        <SurfaceFrame
                          as="span"
                          emphasis="soft"
                          radius={tokens.radii.full}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            alignSelf: "flex-start",
                            paddingInline: 8,
                            height: 20,
                            fontFamily,
                            fontSize: tokens.typography.xs.fontSize,
                          }}
                          tier="base"
                          tone={card.tone ?? "neutral"}
                        >
                          <TextPrimitive as="span">{card.tag}</TextPrimitive>
                        </SurfaceFrame>
                      ) : null}
                    </SurfaceFrame>
                  </Box>
                );
              })}
            </Box>
          </SurfaceFrame>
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
