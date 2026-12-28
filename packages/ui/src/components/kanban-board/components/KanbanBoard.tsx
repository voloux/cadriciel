import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  PillRadiusResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { KANBAN_DRAG_SETTLE_TRANSITION } from "../constants/kanban_drag_settle_transition.js";
import { KanbanBoardController } from "../controllers/kanban_board_controller.js";
import { KanbanBoardStyleResolver } from "../styles/kanban_board_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { KanbanBoardProps } from "../types/kanban_board_props.js";
import type { KanbanBoardState } from "../types/kanban_board_state.js";

export function KanbanBoard(props: KanbanBoardProps): ReactElement {
  const { columns, onMoveCard, onMoveColumn, ariaLabel, id, testId, style, ref } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = useVolouxContext().direction === "rtl";
  const dndConfig = config.interaction.dragAndDrop;
  const dndEnabled = dndConfig.enabled;
  const activationDistancePx = Math.max(0, dndConfig.activationDistancePx);
  const touchLongPressToDrag = dndConfig.touchLongPressToDrag;
  const dropPreviewStyle = dndConfig.dropPreviewStyle;
  const autoScrollEdgePx = dndConfig.autoScrollEdgePx;
  const longPressDelayMs = config.interaction.gestures.longPressDelayMs;

  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const boardElementRef = useRef<unknown>(null);
  const columnRefs = useRef<Map<string, unknown>>(new Map());
  const cardRefs = useRef<Map<string, unknown>>(new Map());
  const columnHeaderRefs = useRef<Map<string, unknown>>(new Map());
  const buttonRefs = useRef<Map<string, unknown>>(new Map());

  const [state, controller] = useMvcController<KanbanBoardState, KanbanBoardController>(
    () => new KanbanBoardController({ columns }),
    (ctrl) => {
      ctrl.syncColumns(columns);
    },
  );

  useEffect(() => {
    controller.consumePendingFocus(
      columns,
      columnHeaderRefs.current,
      cardRefs.current,
      buttonRefs.current,
    );
  });

  useEffect(() => {
    if (
      (state.draggingCardId === null && state.draggingColumnId === null) ||
      typeof globalThis.addEventListener !== "function"
    ) {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        controller.handleGlobalEscape(
          cardRefs.current,
          columnRefs.current,
          reducedMotion,
          tactile.trigger,
        );
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [controller, state.draggingCardId, state.draggingColumnId, reducedMotion, tactile.trigger]);

  const assignBoardRef = useCallback(
    (node: unknown): void => {
      boardElementRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const boardStyle = useMemo(
    () =>
      KanbanBoardStyleResolver.resolveBoardStyle({
        tokens,
        fontFamily,
        foreground: schemeTokens.foreground,
        style,
      }),
    [tokens, fontFamily, schemeTokens.foreground, style],
  );

  const columnWidth = `min(${String(TextScaleResolver.resolveRoom(tokens, 260))}px, 100%)`;

  return (
    <Box
      ariaLabel={ariaLabel ?? "Kanban board"}
      as="section"
      id={id}
      ref={assignBoardRef}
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

        const isColumnDropTarget =
          (state.dropTarget !== null && state.dropTarget.columnId === column.id) ||
          (state.columnDropIndex === columnIndex &&
            state.draggingColumnId !== null &&
            state.draggingColumnId !== column.id);
        const isDraggingColumn = state.draggingColumnId === column.id;
        const canReorderColumn = dndEnabled && onMoveColumn !== undefined;
        let columnHeaderCursor: PrimitiveStyle["cursor"] | undefined;
        if (canReorderColumn) {
          columnHeaderCursor = isDraggingColumn ? "grabbing" : "grab";
        }

        return (
          <SurfaceFrame
            emphasis="soft"
            key={column.id}
            radius={ComponentTokenOverrideResolver.resolvePartRadius(tokens, "cardRadius", "lg")}
            ref={(el) => {
              if (el === null) {
                columnRefs.current.delete(column.id);
              } else {
                columnRefs.current.set(column.id, el);
              }
            }}
            state={isColumnDropTarget ? "selected" : "rest"}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: tokens.spacing["3"] ?? 12,
              minWidth: columnWidth,
              flexGrow: 1,
              flexShrink: 0,
              // Without a basis a column gets as wide as its longest title on one line.
              flexBasis: columnWidth,
              padding: tokens.spacing["3"] ?? 12,
              boxSizing: "border-box",
              opacity: isDraggingColumn ? 0.9 : 1,
              position: isDraggingColumn ? "relative" : undefined,
              zIndex: isDraggingColumn ? 6 : undefined,
              backgroundColor: isColumnDropTarget
                ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
                : undefined,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testID={testId !== undefined ? `${testId}-column-${column.id}` : undefined}
            tier={isDraggingColumn ? "overlay" : "recessed"}
            tone={isColumnDropTarget ? "brand" : "neutral"}
          >
            <Box
              holdsTouch={canReorderColumn ? isDraggingColumn : undefined}
              onKeyDown={(event) => {
                controller.handleColumnHeaderKeyDown(event, column.id, column.title, columnIndex, {
                  dndEnabled,
                  activationDistancePx,
                  touchLongPressToDrag,
                  autoScrollEdgePx,
                  longPressDelayMs,
                  isRtl,
                  reducedMotion,
                  boardNode: boardElementRef.current,
                  columnNodes: columnRefs.current,
                  cardNodes: cardRefs.current,
                  onMoveCard,
                  onMoveColumn,
                  onTactile: tactile.trigger,
                });
              }}
              onLostPointerCapture={
                canReorderColumn
                  ? (event) => {
                      controller.clearColumnDragState(columnRefs.current, reducedMotion, event);
                    }
                  : undefined
              }
              onPointerCancel={
                canReorderColumn
                  ? (event) => {
                      controller.clearColumnDragState(columnRefs.current, reducedMotion, event);
                    }
                  : undefined
              }
              onPointerDown={
                canReorderColumn
                  ? (event) => {
                      controller.handleColumnPointerDown(
                        event,
                        column.id,
                        column.title,
                        columnIndex,
                        {
                          dndEnabled,
                          activationDistancePx,
                          touchLongPressToDrag,
                          autoScrollEdgePx,
                          longPressDelayMs,
                          isRtl,
                          reducedMotion,
                          boardNode: boardElementRef.current,
                          columnNodes: columnRefs.current,
                          cardNodes: cardRefs.current,
                          onMoveCard,
                          onMoveColumn,
                          onTactile: tactile.trigger,
                        },
                      );
                    }
                  : undefined
              }
              onPointerMove={
                canReorderColumn
                  ? (event) => {
                      controller.handleColumnPointerMove(event, {
                        dndEnabled,
                        activationDistancePx,
                        touchLongPressToDrag,
                        autoScrollEdgePx,
                        longPressDelayMs,
                        isRtl,
                        reducedMotion,
                        boardNode: boardElementRef.current,
                        columnNodes: columnRefs.current,
                        cardNodes: cardRefs.current,
                        onMoveCard,
                        onMoveColumn,
                        onTactile: tactile.trigger,
                      });
                    }
                  : undefined
              }
              onPointerUp={
                canReorderColumn
                  ? (event) => {
                      controller.handleColumnPointerUp(event, {
                        dndEnabled,
                        activationDistancePx,
                        touchLongPressToDrag,
                        autoScrollEdgePx,
                        longPressDelayMs,
                        isRtl,
                        reducedMotion,
                        boardNode: boardElementRef.current,
                        columnNodes: columnRefs.current,
                        cardNodes: cardRefs.current,
                        onMoveCard,
                        onMoveColumn,
                        onTactile: tactile.trigger,
                      });
                    }
                  : undefined
              }
              ref={(el) => {
                if (el === null) {
                  columnHeaderRefs.current.delete(column.id);
                } else {
                  columnHeaderRefs.current.set(column.id, el);
                }
              }}
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: tokens.spacing["2"] ?? 8,
                cursor: columnHeaderCursor,
                touchAction: canReorderColumn && !touchLongPressToDrag ? "none" : undefined,
                userSelect: canReorderColumn ? "none" : undefined,
              }}
              tabIndex={onMoveColumn !== undefined ? 0 : undefined}
              testId={testId !== undefined ? `${testId}-column-header-${column.id}` : undefined}
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  flexShrink: 1,
                  gap: tokens.spacing["2"] ?? 8,
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {column.title}
                </TextPrimitive>

                <SurfaceFrame
                  as="span"
                  distinct
                  emphasis="soft"
                  radius={PillRadiusResolver.resolveBadge(tokens)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    paddingInline: tokens.spacing["2"] ?? 8,
                    height: TextScaleResolver.resolveRoom(tokens, 20),
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                    fontVariantNumeric: config.typography.tabularNumerals
                      ? "tabular-nums"
                      : undefined,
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
                  radius={PillRadiusResolver.resolveBadge(tokens)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: tokens.spacing["1"] ?? 4,
                    paddingInline: tokens.spacing["2"] ?? 8,
                    height: TextScaleResolver.resolveRoom(tokens, 20),
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  }}
                  testID={testId !== undefined ? `${testId}-wip-warning-${column.id}` : undefined}
                  tier="base"
                  tone="warning"
                >
                  <Icon name="exclamation-triangle" size="xs" />
                  <TextPrimitive as="span" style={UiLabelStyleResolver.resolveBadge(config)}>
                    WIP limit
                  </TextPrimitive>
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
                const isDragging = state.draggingCardId === card.id;
                const isDropBefore =
                  state.dropTarget !== null &&
                  state.dropTarget.columnId === column.id &&
                  state.dropTarget.beforeIndex === cardIndex &&
                  state.draggingCardId !== card.id;
                const shouldShiftSibling =
                  !isDragging &&
                  !reducedMotion &&
                  state.dropTarget !== null &&
                  state.dropTarget.columnId === column.id &&
                  cardIndex >= state.dropTarget.beforeIndex;

                const isCardActive =
                  state.hoveredCardId === card.id || state.focusedCardId === card.id;

                const cardDropStyle = KanbanBoardStyleResolver.resolveCardDropStyle(
                  isDropBefore,
                  dropPreviewStyle,
                  tokens,
                  schemeTokens,
                );

                let cardCursor: PrimitiveStyle["cursor"] | undefined;
                if (dndEnabled) {
                  cardCursor = isDragging ? "grabbing" : "grab";
                }

                return (
                  <Box
                    as="li"
                    holdsTouch={dndEnabled ? isDragging : undefined}
                    key={card.id}
                    onBlur={() => {
                      controller.clearFocusedCard(card.id);
                    }}
                    onFocus={() => {
                      controller.setFocusedCard(card.id, focusModality.shouldShowFocusRing());
                    }}
                    onKeyDown={(event) => {
                      controller.handleCardKeyDown(event, card, columnIndex, cardIndex, {
                        dndEnabled,
                        activationDistancePx,
                        touchLongPressToDrag,
                        autoScrollEdgePx,
                        longPressDelayMs,
                        isRtl,
                        reducedMotion,
                        boardNode: boardElementRef.current,
                        columnNodes: columnRefs.current,
                        cardNodes: cardRefs.current,
                        onMoveCard,
                        onMoveColumn,
                        onTactile: tactile.trigger,
                      });
                    }}
                    onLostPointerCapture={(event) => {
                      controller.clearCardDragState(cardRefs.current, reducedMotion, event);
                    }}
                    onPointerCancel={(event) => {
                      controller.clearCardDragState(cardRefs.current, reducedMotion, event);
                    }}
                    onPointerDown={(event) => {
                      controller.handleCardPointerDown(event, card, column.id, cardIndex, {
                        dndEnabled,
                        activationDistancePx,
                        touchLongPressToDrag,
                        autoScrollEdgePx,
                        longPressDelayMs,
                        isRtl,
                        reducedMotion,
                        boardNode: boardElementRef.current,
                        columnNodes: columnRefs.current,
                        cardNodes: cardRefs.current,
                        onMoveCard,
                        onMoveColumn,
                        onTactile: tactile.trigger,
                      });
                    }}
                    onPointerEnter={() => {
                      controller.setHoveredCardId(card.id);
                    }}
                    onPointerLeave={() => {
                      controller.clearHoveredCardId(card.id);
                    }}
                    onPointerMove={(event) => {
                      controller.handleCardPointerMove(event, {
                        dndEnabled,
                        activationDistancePx,
                        touchLongPressToDrag,
                        autoScrollEdgePx,
                        longPressDelayMs,
                        isRtl,
                        reducedMotion,
                        boardNode: boardElementRef.current,
                        columnNodes: columnRefs.current,
                        cardNodes: cardRefs.current,
                        onMoveCard,
                        onMoveColumn,
                        onTactile: tactile.trigger,
                      });
                    }}
                    onPointerUp={(event) => {
                      controller.handleCardPointerUp(event, {
                        dndEnabled,
                        activationDistancePx,
                        touchLongPressToDrag,
                        autoScrollEdgePx,
                        longPressDelayMs,
                        isRtl,
                        reducedMotion,
                        boardNode: boardElementRef.current,
                        columnNodes: columnRefs.current,
                        cardNodes: cardRefs.current,
                        onMoveCard,
                        onMoveColumn,
                        onTactile: tactile.trigger,
                      });
                    }}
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
                      outlineStyle: "none",
                      cursor: cardCursor,
                      // The browser scrolls until a long press has picked up the card.
                      touchAction: dndEnabled && !touchLongPressToDrag ? "none" : undefined,
                      userSelect: dndEnabled ? "none" : undefined,
                      position: isDragging ? "relative" : undefined,
                      zIndex: isDragging ? 5 : undefined,
                      transform: shouldShiftSibling ? "translateY(6px)" : undefined,
                      transition:
                        isDragging || reducedMotion ? undefined : KANBAN_DRAG_SETTLE_TRANSITION,
                      ...cardDropStyle,
                    }}
                    tabIndex={0}
                    testId={testId !== undefined ? `${testId}-card-${card.id}` : undefined}
                  >
                    <SurfaceFrame
                      emphasis="outline"
                      focused={state.focusRingCardId === card.id && state.focusedBtnKey === null}
                      radius={ComponentTokenOverrideResolver.resolvePartRadius(
                        tokens,
                        "cardRadius",
                        "md",
                      )}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: tokens.spacing["1.5"] ?? 6,
                        padding: tokens.spacing["3"] ?? 12,
                        boxSizing: "border-box",
                      }}
                      tier={isDragging ? "overlay" : "raised"}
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
                            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                            fontWeight: FontWeightStyleResolver.resolve(
                              config.typography.weights.medium,
                            ),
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
                            gap: tokens.spacing["0.5"] ?? 2,
                            flexShrink: 0,
                            opacity: isCardActive ? 1 : 0,
                            transition: reducedMotion
                              ? undefined
                              : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                          }}
                        >
                          <PressablePrimitive
                            ariaLabel={`Move ${card.title} ${isRtl ? "right" : "left"}`}
                            disabled={!canMoveLeft}
                            onBlur={() => {
                              controller.clearFocusedBtnKey(`left-${card.id}`);
                            }}
                            onFocus={() => {
                              controller.setFocusedBtn(
                                card.id,
                                `left-${card.id}`,
                                focusModality.shouldShowFocusRing(),
                              );
                            }}
                            onHoverIn={() => {
                              controller.setHoveredBtnKey(`left-${card.id}`);
                            }}
                            onHoverOut={() => {
                              controller.clearHoveredBtnKey(`left-${card.id}`);
                            }}
                            onPress={() => {
                              controller.moveCardByDelta(
                                card,
                                columnIndex,
                                -1,
                                "prev",
                                onMoveCard,
                                tactile.trigger,
                              );
                            }}
                            ref={(el) => {
                              if (el === null) {
                                buttonRefs.current.delete(`prev-${card.id}`);
                              } else {
                                buttonRefs.current.set(`prev-${card.id}`, el);
                              }
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: TextScaleResolver.resolveRoom(tokens, 24),
                              height: TextScaleResolver.resolveRoom(tokens, 24),
                              padding: 0,
                              margin: 0,
                              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                              borderWidth: 0,
                              outlineStyle: "none",
                              backgroundColor:
                                state.hoveredBtnKey === `left-${card.id}` && canMoveLeft
                                  ? TonalFillResolver.resolve(schemeTokens)
                                  : "transparent",
                              boxShadow:
                                state.focusedBtnKey === `left-${card.id}`
                                  ? focusRingShadow
                                  : undefined,
                              color: schemeTokens.foregroundMuted,
                              opacity: canMoveLeft ? 1 : 0.35,
                            }}
                            testId={
                              testId !== undefined ? `${testId}-move-left-${card.id}` : undefined
                            }
                            type="button"
                          >
                            <Icon mirrorInRtl name="chevron-left" size="sm" />
                          </PressablePrimitive>

                          <PressablePrimitive
                            ariaLabel={`Move ${card.title} ${isRtl ? "left" : "right"}`}
                            disabled={!canMoveRight}
                            onBlur={() => {
                              controller.clearFocusedBtnKey(`right-${card.id}`);
                            }}
                            onFocus={() => {
                              controller.setFocusedBtn(
                                card.id,
                                `right-${card.id}`,
                                focusModality.shouldShowFocusRing(),
                              );
                            }}
                            onHoverIn={() => {
                              controller.setHoveredBtnKey(`right-${card.id}`);
                            }}
                            onHoverOut={() => {
                              controller.clearHoveredBtnKey(`right-${card.id}`);
                            }}
                            onPress={() => {
                              controller.moveCardByDelta(
                                card,
                                columnIndex,
                                1,
                                "next",
                                onMoveCard,
                                tactile.trigger,
                              );
                            }}
                            ref={(el) => {
                              if (el === null) {
                                buttonRefs.current.delete(`next-${card.id}`);
                              } else {
                                buttonRefs.current.set(`next-${card.id}`, el);
                              }
                            }}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              width: TextScaleResolver.resolveRoom(tokens, 24),
                              height: TextScaleResolver.resolveRoom(tokens, 24),
                              padding: 0,
                              margin: 0,
                              borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                              borderWidth: 0,
                              outlineStyle: "none",
                              backgroundColor:
                                state.hoveredBtnKey === `right-${card.id}` && canMoveRight
                                  ? TonalFillResolver.resolve(schemeTokens)
                                  : "transparent",
                              boxShadow:
                                state.focusedBtnKey === `right-${card.id}`
                                  ? focusRingShadow
                                  : undefined,
                              color: schemeTokens.foregroundMuted,
                              opacity: canMoveRight ? 1 : 0.35,
                            }}
                            testId={
                              testId !== undefined ? `${testId}-move-right-${card.id}` : undefined
                            }
                            type="button"
                          >
                            <Icon mirrorInRtl name="chevron-right" size="sm" />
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
                            lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
                          radius={PillRadiusResolver.resolveBadge(tokens)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            alignSelf: "flex-start",
                            paddingInline: tokens.spacing["2"] ?? 8,
                            height: TextScaleResolver.resolveRoom(tokens, 20),
                            fontFamily,
                            fontSize: tokens.typography.xs.fontSize,
                          }}
                          tier="base"
                          tone={card.tone ?? "neutral"}
                        >
                          <TextPrimitive
                            as="span"
                            style={UiLabelStyleResolver.resolveBadge(config)}
                          >
                            {card.tag}
                          </TextPrimitive>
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
        <TextPrimitive as="span">{state.announcement}</TextPrimitive>
      </Box>
    </Box>
  );
}
