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
  DomInteractionController,
  FontWeightStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";
import { SORTABLE_DRAG_SETTLE_TRANSITION } from "../constants/sortable_drag_settle_transition.js";
import { SortableListController } from "../controllers/sortable_list_controller.js";
import { SortableListStyleResolver } from "../styles/sortable_list_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SortableListProps } from "../types/sortable_list_props.js";
import type { SortableListState } from "../types/sortable_list_state.js";

export function SortableList(props: SortableListProps): ReactElement {
  const { items, onReorder, orientation = "vertical", ariaLabel, id, testId, style, ref } = props;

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

  const listElementRef = useRef<unknown>(null);
  const itemRefs = useRef<Map<string, unknown>>(new Map());
  const buttonRefs = useRef<Map<string, unknown>>(new Map());
  const focusedItemIdRef = useRef<string | null>(null);
  const prevItemIdsRef = useRef<readonly string[]>([]);

  const [state, controller] = useMvcController<SortableListState, SortableListController>(
    () => new SortableListController({ items }),
    (ctrl) => {
      ctrl.syncItems(items);
    },
  );

  useEffect(() => {
    controller.consumePendingFocus(items, itemRefs.current, buttonRefs.current);
  });

  useEffect(() => {
    const nextIds = items.map((entry) => entry.id);
    const prevIds = prevItemIdsRef.current;
    const focusedId = focusedItemIdRef.current;
    if (focusedId !== null && prevIds.includes(focusedId) && !nextIds.includes(focusedId)) {
      const prevIdx = prevIds.indexOf(focusedId);
      const fallbackIdx = Math.min(prevIdx, nextIds.length - 1);
      const fallbackId = fallbackIdx >= 0 ? nextIds[fallbackIdx] : undefined;
      if (fallbackId !== undefined) {
        focusedItemIdRef.current = fallbackId;
        DomInteractionController.focusDomElement(itemRefs.current.get(fallbackId));
      } else {
        focusedItemIdRef.current = null;
        DomInteractionController.focusDomElement(listElementRef.current);
      }
    }
    prevItemIdsRef.current = nextIds;
  }, [items]);

  useEffect(() => {
    if (state.draggingId === null || typeof globalThis.addEventListener !== "function") {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        controller.handleGlobalEscape(itemRefs.current, reducedMotion, tactile.trigger);
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [controller, state.draggingId, reducedMotion, tactile.trigger]);

  const assignListRef = useCallback(
    (node: unknown): void => {
      listElementRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  const isHorizontal = orientation === "horizontal";

  const listStyle = useMemo(
    () =>
      SortableListStyleResolver.resolveListStyle({
        isHorizontal,
        tokens,
        fontFamily,
        foreground: schemeTokens.foreground,
        style,
      }),
    [isHorizontal, tokens, fontFamily, schemeTokens.foreground, style],
  );

  return (
    <>
      <Box
        ariaLabel={ariaLabel ?? "Sortable list"}
        as="ol"
        id={id}
        ref={assignListRef}
        role="list"
        style={listStyle}
        testId={testId}
      >
        {items.map((item, index) => {
          const isDisabled = item.disabled === true;
          const canMovePrev = !isDisabled && index > 0;
          const canMoveNext = !isDisabled && index < items.length - 1;
          const isDragging = state.draggingId === item.id;
          const isDropTarget =
            state.dropIndex === index && state.draggingId !== null && !isDragging;
          const draggedIndex =
            state.draggingId !== null
              ? items.findIndex((entry) => entry.id === state.draggingId)
              : -1;
          let siblingShiftTransform: string | undefined;
          if (!isDragging && !reducedMotion && state.dropIndex !== null && draggedIndex !== -1) {
            if (
              draggedIndex < state.dropIndex &&
              index > draggedIndex &&
              index <= state.dropIndex
            ) {
              siblingShiftTransform = isHorizontal ? "translateX(-6px)" : "translateY(-6px)";
            } else if (
              draggedIndex > state.dropIndex &&
              index >= state.dropIndex &&
              index < draggedIndex
            ) {
              siblingShiftTransform = isHorizontal ? "translateX(6px)" : "translateY(6px)";
            }
          }

          const isRowActive = state.hoveredItemId === item.id || state.focusedItemId === item.id;
          const dropsAfterTarget =
            draggedIndex !== -1 && state.dropIndex !== null && draggedIndex < state.dropIndex;
          const showDropLine = isDropTarget && dropPreviewStyle === "line";
          const dropLineOffset = -((tokens.spacing["2"] ?? 8) / 2 + 1);
          let dropLineStyle: PrimitiveStyle;
          if (isHorizontal) {
            dropLineStyle = dropsAfterTarget
              ? { top: 0, bottom: 0, width: 2, insetInlineEnd: dropLineOffset }
              : { top: 0, bottom: 0, width: 2, insetInlineStart: dropLineOffset };
          } else {
            dropLineStyle = dropsAfterTarget
              ? { left: 0, right: 0, height: 2, bottom: dropLineOffset }
              : { left: 0, right: 0, height: 2, top: dropLineOffset };
          }
          const dropIndicatorStyle = SortableListStyleResolver.resolveDropIndicatorStyle(
            isDropTarget,
            dropPreviewStyle,
            schemeTokens,
          );

          const canDrag = dndEnabled && !isDisabled;

          return (
            <Box
              as="li"
              holdsTouch={canDrag ? isDragging : undefined}
              key={item.id}
              onBlur={() => {
                controller.clearFocusedItem(item.id);
              }}
              onFocus={() => {
                focusedItemIdRef.current = item.id;
                controller.setFocusedItem(item.id, focusModality.shouldShowFocusRing());
              }}
              onKeyDown={(event) => {
                controller.handleItemKeyDown(event, index, item, {
                  dndEnabled,
                  activationDistancePx,
                  touchLongPressToDrag,
                  autoScrollEdgePx,
                  longPressDelayMs,
                  isHorizontal,
                  isRtl,
                  reducedMotion,
                  listNode: listElementRef.current,
                  itemNodes: itemRefs.current,
                  onReorder,
                  onTactile: tactile.trigger,
                });
              }}
              onLostPointerCapture={(event) => {
                controller.clearDrag(itemRefs.current, reducedMotion, event);
              }}
              onPointerCancel={(event) => {
                controller.clearDrag(itemRefs.current, reducedMotion, event);
              }}
              onPointerDown={(event) => {
                controller.handlePointerDown(event, index, item, {
                  dndEnabled,
                  activationDistancePx,
                  touchLongPressToDrag,
                  autoScrollEdgePx,
                  longPressDelayMs,
                  isHorizontal,
                  isRtl,
                  reducedMotion,
                  listNode: listElementRef.current,
                  itemNodes: itemRefs.current,
                  onReorder,
                  onTactile: tactile.trigger,
                });
              }}
              onPointerEnter={() => {
                controller.setHoveredItemId(item.id);
              }}
              onPointerLeave={() => {
                controller.clearHoveredItemId(item.id);
              }}
              onPointerMove={(event) => {
                controller.handlePointerMove(event, {
                  dndEnabled,
                  activationDistancePx,
                  touchLongPressToDrag,
                  autoScrollEdgePx,
                  longPressDelayMs,
                  isHorizontal,
                  isRtl,
                  reducedMotion,
                  listNode: listElementRef.current,
                  itemNodes: itemRefs.current,
                  onReorder,
                  onTactile: tactile.trigger,
                });
              }}
              onPointerUp={(event) => {
                controller.handlePointerUp(event, {
                  dndEnabled,
                  activationDistancePx,
                  touchLongPressToDrag,
                  autoScrollEdgePx,
                  longPressDelayMs,
                  isHorizontal,
                  isRtl,
                  reducedMotion,
                  listNode: listElementRef.current,
                  itemNodes: itemRefs.current,
                  onReorder,
                  onTactile: tactile.trigger,
                });
              }}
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
                minContentWidth: isHorizontal
                  ? SortableListStyleResolver.resolveItemContentWidth(item, tokens)
                  : undefined,
                opacity: isDragging ? 0.92 : 1,
                outlineStyle: "none",
                position: "relative",
                zIndex: isDragging ? 4 : undefined,
                transform: siblingShiftTransform,
                transition:
                  isDragging || reducedMotion ? undefined : SORTABLE_DRAG_SETTLE_TRANSITION,
                // The browser scrolls until a long press has picked up the item.
                touchAction: canDrag && !touchLongPressToDrag ? "none" : undefined,
                userSelect: canDrag ? "none" : undefined,
              }}
              tabIndex={isDisabled ? -1 : 0}
              testId={testId !== undefined ? `${testId}-item-${item.id}` : undefined}
            >
              {showDropLine ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    pointerEvents: "none",
                    borderRadius: tokens.radii.full,
                    backgroundColor: schemeTokens.ramps.brand.step9,
                    ...dropLineStyle,
                  }}
                  testId={testId !== undefined ? `${testId}-drop-line` : undefined}
                />
              ) : null}
              <SurfaceFrame
                emphasis="outline"
                focused={state.focusRingItemId === item.id && state.focusedBtnKey === null}
                radius={tokens.radii.md}
                state={SortableListStyleResolver.resolveItemSurfaceState(isDisabled, isDropTarget)}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: tokens.spacing["3"] ?? 12,
                  paddingInline: tokens.spacing["3"] ?? 12,
                  paddingBlock: tokens.spacing["2.5"] ?? 10,
                  boxSizing: "border-box",
                  transition: reducedMotion
                    ? undefined
                    : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  ...dropIndicatorStyle,
                }}
                tier={isDragging ? "overlay" : "raised"}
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
                    onPointerDown={() => {
                      controller.handleGripPointerDown();
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: schemeTokens.foregroundMuted,
                      cursor: isDisabled ? "not-allowed" : "grab",
                      flexShrink: 0,
                      touchAction: canDrag ? "none" : undefined,
                    }}
                    testId={testId !== undefined ? `${testId}-grip-${item.id}` : undefined}
                  >
                    <Icon name="grip-vertical" size="md" />
                  </Box>

                  <Box
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: tokens.spacing["0.5"] ?? 2,
                      minWidth: 0,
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
                      {item.label}
                    </TextPrimitive>

                    {item.description !== undefined ? (
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily,
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
                    gap: tokens.spacing["0.5"] ?? 2,
                    flexShrink: 0,
                    opacity: isRowActive ? 1 : 0,
                    transition: reducedMotion
                      ? undefined
                      : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                >
                  <PressablePrimitive
                    ariaLabel={
                      isHorizontal
                        ? `Move ${item.label} ${isRtl ? "right" : "left"}`
                        : `Move ${item.label} up`
                    }
                    disabled={!canMovePrev}
                    onBlur={() => {
                      controller.clearFocusedBtnKey(`up-${item.id}`);
                    }}
                    onFocus={() => {
                      controller.setFocusedBtn(
                        item.id,
                        `up-${item.id}`,
                        focusModality.shouldShowFocusRing(),
                      );
                    }}
                    onHoverIn={() => {
                      controller.setHoveredBtnKey(`up-${item.id}`);
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredBtnKey(`up-${item.id}`);
                    }}
                    onPress={() => {
                      controller.moveItem(index, -1, item, "prev", onReorder, tactile.trigger);
                    }}
                    ref={(el) => {
                      if (el === null) {
                        buttonRefs.current.delete(`prev-${item.id}`);
                      } else {
                        buttonRefs.current.set(`prev-${item.id}`, el);
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: TextScaleResolver.resolveRoom(tokens, 28),
                      height: TextScaleResolver.resolveRoom(tokens, 28),
                      padding: 0,
                      margin: 0,
                      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                      borderWidth: 0,
                      outlineStyle: "none",
                      backgroundColor:
                        state.hoveredBtnKey === `up-${item.id}` && canMovePrev
                          ? TonalFillResolver.resolve(schemeTokens)
                          : "transparent",
                      boxShadow:
                        state.focusedBtnKey === `up-${item.id}` ? focusRingShadow : undefined,
                      color: schemeTokens.foregroundMuted,
                      opacity: canMovePrev ? 1 : 0.35,
                    }}
                    testId={testId !== undefined ? `${testId}-move-up-${item.id}` : undefined}
                    type="button"
                  >
                    <Icon
                      mirrorInRtl
                      name={isHorizontal ? "chevron-left" : "chevron-up"}
                      size="sm"
                    />
                  </PressablePrimitive>

                  <PressablePrimitive
                    ariaLabel={
                      isHorizontal
                        ? `Move ${item.label} ${isRtl ? "left" : "right"}`
                        : `Move ${item.label} down`
                    }
                    disabled={!canMoveNext}
                    onBlur={() => {
                      controller.clearFocusedBtnKey(`down-${item.id}`);
                    }}
                    onFocus={() => {
                      controller.setFocusedBtn(
                        item.id,
                        `down-${item.id}`,
                        focusModality.shouldShowFocusRing(),
                      );
                    }}
                    onHoverIn={() => {
                      controller.setHoveredBtnKey(`down-${item.id}`);
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredBtnKey(`down-${item.id}`);
                    }}
                    onPress={() => {
                      controller.moveItem(index, 1, item, "next", onReorder, tactile.trigger);
                    }}
                    ref={(el) => {
                      if (el === null) {
                        buttonRefs.current.delete(`next-${item.id}`);
                      } else {
                        buttonRefs.current.set(`next-${item.id}`, el);
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: TextScaleResolver.resolveRoom(tokens, 28),
                      height: TextScaleResolver.resolveRoom(tokens, 28),
                      padding: 0,
                      margin: 0,
                      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
                      borderWidth: 0,
                      outlineStyle: "none",
                      backgroundColor:
                        state.hoveredBtnKey === `down-${item.id}` && canMoveNext
                          ? TonalFillResolver.resolve(schemeTokens)
                          : "transparent",
                      boxShadow:
                        state.focusedBtnKey === `down-${item.id}` ? focusRingShadow : undefined,
                      color: schemeTokens.foregroundMuted,
                      opacity: canMoveNext ? 1 : 0.35,
                    }}
                    testId={testId !== undefined ? `${testId}-move-down-${item.id}` : undefined}
                    type="button"
                  >
                    <Icon
                      mirrorInRtl
                      name={isHorizontal ? "chevron-right" : "chevron-down"}
                      size="sm"
                    />
                  </PressablePrimitive>
                </Box>
              </SurfaceFrame>
            </Box>
          );
        })}
      </Box>

      {/* Not in the list, which only has items. It is fixed so that no page gets longer by it. */}
      <Box
        ariaLive="polite"
        role="status"
        style={{
          position: "fixed",
          insetBlockStart: 0,
          insetInlineStart: 0,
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
    </>
  );
}
