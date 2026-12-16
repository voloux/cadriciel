import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { computeEdgeAutoscroll } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { isNestedInteractiveEvent } from "../../card/utils/is-nested-interactive-event.js";
import { reorderSortableItems } from "../utils/reorder-sortable-items.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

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
  readonly pointerType?: string | undefined;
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
  readonly target: SortablePointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}

interface SortablePendingFocus {
  readonly itemId: string;
  readonly part: "item" | "prev" | "next";
  readonly sourceItems: readonly SortableItem[];
  readonly requestedAt: number;
}

const PENDING_FOCUS_TTL_MS = 1000;

function applyEdgeScroll(node: unknown, deltaX: number, deltaY: number): void {
  if (typeof node === "object" && node !== null) {
    if (deltaX !== 0 && "scrollLeft" in node && typeof node.scrollLeft === "number") {
      Reflect.set(node, "scrollLeft", node.scrollLeft + deltaX);
    }
    if (deltaY !== 0 && "scrollTop" in node && typeof node.scrollTop === "number") {
      Reflect.set(node, "scrollTop", node.scrollTop + deltaY);
    }
  }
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
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const isRtl = config.layout.direction === "rtl";
  const dndConfig = config.interaction.dragAndDrop;
  const dndEnabled = dndConfig.enabled;
  const activationDistancePx = Math.max(0, dndConfig.activationDistancePx);
  const touchLongPressToDrag = dndConfig.touchLongPressToDrag;
  const dropPreviewStyle = dndConfig.dropPreviewStyle;
  const autoScrollEdgePx = dndConfig.autoScrollEdgePx;
  const longPressDelayMs = config.interaction.gestures.longPressDelayMs;

  const [announcement, setAnnouncement] = useState<string>("");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [hoveredBtnKey, setHoveredBtnKey] = useState<string | null>(null);
  const [focusedBtnKey, setFocusedBtnKey] = useState<string | null>(null);
  const [focusRingItemId, setFocusRingItemId] = useState<string | null>(null);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const dragRef = useRef<SortableDragState | null>(null);
  const dropIndexRef = useRef<number | null>(null);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listElementRef = useRef<unknown>(null);
  const itemRefs = useRef<Map<string, unknown>>(new Map());
  const buttonRefs = useRef<Map<string, unknown>>(new Map());
  const pendingFocusRef = useRef<SortablePendingFocus | null>(null);

  // A keyboard or button move re-inserts the moved <li>, which drops DOM focus (and a move
  // button that reaches an end becomes disabled). Put focus back where the user was working.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending === null) {
      return;
    }
    if (Date.now() - pending.requestedAt > PENDING_FOCUS_TTL_MS) {
      pendingFocusRef.current = null;
      return;
    }
    if (pending.sourceItems === items) {
      // The owner has not applied the reorder yet.
      return;
    }
    pendingFocusRef.current = null;
    const index = items.findIndex((entry) => entry.id === pending.itemId);
    if (index === -1) {
      return;
    }
    const canUseButton =
      (pending.part === "prev" && index > 0) ||
      (pending.part === "next" && index < items.length - 1);
    focusDomElement(
      canUseButton
        ? buttonRefs.current.get(`${pending.part}-${pending.itemId}`)
        : itemRefs.current.get(pending.itemId),
    );
  });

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

  const clearTouchTimer = useCallback((): void => {
    if (touchTimerRef.current !== null) {
      clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => (): void => {
      clearTouchTimer();
    },
    [clearTouchTimer],
  );

  const isHorizontal = orientation === "horizontal";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  // Resolves the index the dragged item would end up at (the same "final index" contract
  // as `reorderSortableItems` and `onReorder`): the number of other items that sit before
  // the pointer. The dragged item's own (translated) box is never measured.
  const resolveDropIndex = useCallback(
    (clientX: number, clientY: number, fromIndex: number): number => {
      const pointer = isHorizontal ? clientX : clientY;
      let slot = 0;
      let measured = false;
      for (let index = 0; index < items.length; index += 1) {
        const entry = items[index];
        if (entry === undefined || index === fromIndex) {
          continue;
        }
        const rect = readItemRect(itemRefs.current.get(entry.id));
        if (rect === null) {
          continue;
        }
        measured = true;
        const midpoint = isHorizontal ? (rect.left + rect.right) / 2 : (rect.top + rect.bottom) / 2;
        const isBeforePointer = isHorizontal && isRtl ? midpoint > pointer : midpoint < pointer;
        if (isBeforePointer) {
          slot += 1;
        }
      }
      return measured ? slot : fromIndex;
    },
    [items, isHorizontal, isRtl],
  );

  const handlePointerDown = useCallback(
    (event: SortablePointerEvent, index: number, item: SortableItem): void => {
      if (
        !dndEnabled ||
        item.disabled === true ||
        event.button !== 0 ||
        // Capturing the pointer on the row would swallow the click of its own move buttons.
        isNestedInteractiveEvent(event)
      ) {
        return;
      }
      clearTouchTimer();
      const isTouchPending = event.pointerType === "touch" && touchLongPressToDrag;
      if (!isTouchPending) {
        safeSetPointerCapture(event.currentTarget, event.pointerId);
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
      dragRef.current = nextDrag;

      if (isTouchPending) {
        touchTimerRef.current = setTimeout(() => {
          touchTimerRef.current = null;
          if (dragRef.current === nextDrag) {
            nextDrag.touchReady = true;
            nextDrag.active = true;
            safeSetPointerCapture(nextDrag.target, nextDrag.pointerId);
            setDraggingId(nextDrag.item.id);
            tactile.trigger("dragStart");
          }
        }, longPressDelayMs);
      }
    },
    [clearTouchTimer, dndEnabled, longPressDelayMs, tactile, touchLongPressToDrag],
  );

  const handlePointerMove = useCallback(
    (event: SortablePointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const dist = Math.hypot(dx, dy);

      if (drag.isTouchPending && !drag.touchReady) {
        if (dist >= Math.max(4, activationDistancePx)) {
          clearTouchTimer();
          dragRef.current = null;
        }
        return;
      }

      if (!drag.active && dist < activationDistancePx) {
        return;
      }
      if (!drag.active) {
        drag.active = true;
        setDraggingId(drag.item.id);
        tactile.trigger("dragStart");
      }
      const itemNode = itemRefs.current.get(drag.item.id);
      const tilt = Math.max(-2, Math.min(2, (isHorizontal ? dy : dx) * 0.02));
      const dragTransform = reducedMotion
        ? `translate3d(${String(dx)}px, ${String(dy)}px, 0)`
        : `translate3d(${String(dx)}px, ${String(dy)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
      applyDragStyle(itemNode, dragTransform, "none");

      if (autoScrollEdgePx > 0) {
        const listRect = readItemRect(listElementRef.current);
        if (listRect !== null) {
          const scrollDelta = computeEdgeAutoscroll({
            pointerPos: isHorizontal ? event.clientX : event.clientY,
            containerStart: isHorizontal ? listRect.left : listRect.top,
            containerEnd: isHorizontal ? listRect.right : listRect.bottom,
            edgePx: autoScrollEdgePx,
          });
          if (scrollDelta !== 0) {
            applyEdgeScroll(
              listElementRef.current,
              isHorizontal ? scrollDelta : 0,
              isHorizontal ? 0 : scrollDelta,
            );
          }
        }
      }

      const nextDropIndex = resolveDropIndex(event.clientX, event.clientY, drag.fromIndex);
      if (dropIndexRef.current !== nextDropIndex) {
        dropIndexRef.current = nextDropIndex;
        setDropIndex(nextDropIndex);
        tactile.trigger("dragMove");
      }
    },
    [
      activationDistancePx,
      autoScrollEdgePx,
      clearTouchTimer,
      isHorizontal,
      reducedMotion,
      resolveDropIndex,
      tactile,
    ],
  );

  const clearDrag = useCallback(
    (event?: SortablePointerEvent): void => {
      clearTouchTimer();
      const drag = dragRef.current;
      try {
        safeReleasePointerCapture(event?.currentTarget ?? drag?.target, drag?.pointerId);
      } finally {
        if (drag !== null) {
          const itemNode = itemRefs.current.get(drag.item.id);
          applyDragStyle(itemNode, "", reducedMotion ? "none" : DRAG_SETTLE_TRANSITION);
        }
        dragRef.current = null;
        dropIndexRef.current = null;
        setDraggingId(null);
        setDropIndex(null);
      }
    },
    [clearTouchTimer, reducedMotion],
  );

  useEffect(() => {
    if (draggingId === null || typeof globalThis.addEventListener !== "function") {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        clearDrag();
        tactile.trigger("selection");
        setAnnouncement("Reorder cancelled");
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [clearDrag, draggingId, tactile]);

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
        tactile.trigger("snap");
        setAnnouncement(
          `Moved "${drag.item.label}" to position ${String(targetIndex + 1)} of ${String(items.length)}`,
        );
        onReorder(nextItems, drag.fromIndex, targetIndex);
      }
    },
    [clearDrag, tactile, items, onReorder, resolveDropIndex],
  );

  const moveItem = useCallback(
    (
      fromIndex: number,
      delta: -1 | 1,
      item: SortableItem,
      focusPart: SortablePendingFocus["part"],
    ): void => {
      if (item.disabled === true) {
        return;
      }
      const toIndex = fromIndex + delta;
      if (toIndex < 0 || toIndex >= items.length) {
        return;
      }
      pendingFocusRef.current = {
        itemId: item.id,
        part: focusPart,
        sourceItems: items,
        requestedAt: Date.now(),
      };
      const nextItems = reorderSortableItems(items, fromIndex, toIndex);
      tactile.trigger("snap");
      setAnnouncement(
        `Moved "${item.label}" to position ${String(toIndex + 1)} of ${String(items.length)}`,
      );
      onReorder(nextItems, fromIndex, toIndex);
    },
    [items, tactile, onReorder],
  );

  const handleItemKeyDown = useCallback(
    (event: SortableKeyEvent, index: number, item: SortableItem): void => {
      if (event.key === "Escape" && dragRef.current !== null) {
        event.preventDefault();
        event.stopPropagation();
        clearDrag();
        tactile.trigger("selection");
        setAnnouncement("Reorder cancelled");
        return;
      }
      let prevKey = "ArrowUp";
      let nextKey = "ArrowDown";
      if (isHorizontal) {
        prevKey = isRtl ? "ArrowRight" : "ArrowLeft";
        nextKey = isRtl ? "ArrowLeft" : "ArrowRight";
      }
      if (event.key === prevKey) {
        event.preventDefault();
        event.stopPropagation();
        moveItem(index, -1, item, "item");
        return;
      }
      if (event.key === nextKey) {
        event.preventDefault();
        event.stopPropagation();
        moveItem(index, 1, item, "item");
      }
    },
    [clearDrag, isHorizontal, isRtl, moveItem, tactile],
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
      ref={assignListRef}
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

        const isRowActive = hoveredItemId === item.id || focusedItemId === item.id;

        // `dropIndex` is the dragged item's final index, so when it moves towards the end it
        // lands after the item currently occupying that index.
        const dropsAfterTarget =
          draggedIndex !== -1 && dropIndex !== null && draggedIndex < dropIndex;
        // The line is its own element: per-side border overrides on the surface would fight
        // its `borderWidth` shorthand and strip that edge once the indicator is removed.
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
        let dropIndicatorStyle: PrimitiveStyle = {};
        if (isDropTarget && dropPreviewStyle !== "line") {
          if (dropPreviewStyle === "ghost") {
            dropIndicatorStyle = { backgroundColor: schemeTokens.ramps.brand.step3, opacity: 0.72 };
          } else {
            dropIndicatorStyle = {
              borderStyle: "dashed",
              borderColor: schemeTokens.ramps.brand.step8,
              backgroundColor: schemeTokens.ramps.brand.step2,
            };
          }
        }

        let itemTouchAction = "auto";
        if (dndEnabled) {
          itemTouchAction = isDragging || !touchLongPressToDrag ? "none" : "pan-y";
        }

        return (
          <Box
            as="li"
            key={item.id}
            onBlur={() => {
              setFocusedItemId((prev) => (prev === item.id ? null : prev));
              setFocusRingItemId((prev) => (prev === item.id ? null : prev));
            }}
            onFocus={() => {
              setFocusedItemId(item.id);
              if (focusModality.shouldShowFocusRing()) {
                setFocusRingItemId(item.id);
              }
            }}
            onKeyDown={(event) => {
              handleItemKeyDown(event, index, item);
            }}
            onLostPointerCapture={clearDrag}
            onPointerCancel={clearDrag}
            onPointerDown={(event) => {
              handlePointerDown(event, index, item);
            }}
            onPointerEnter={() => {
              setHoveredItemId(item.id);
            }}
            onPointerLeave={() => {
              setHoveredItemId((prev) => (prev === item.id ? null : prev));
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
              outlineStyle: "none",
              position: "relative",
              zIndex: isDragging ? 4 : undefined,
              transform: siblingShiftTransform,
              transition: isDragging || reducedMotion ? undefined : DRAG_SETTLE_TRANSITION,
              touchAction: itemTouchAction,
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
              focused={focusRingItemId === item.id && focusedBtnKey === null}
              radius={tokens.radii.md}
              state={(() => {
                if (isDisabled) {
                  return "disabled";
                }
                if (isDropTarget) {
                  return "selected";
                }
                return "rest";
              })()}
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
                  <Icon name="grip-vertical" size={16} />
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
                  gap: 2,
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
                    setFocusedBtnKey((prev) => (prev === `up-${item.id}` ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedItemId(item.id);
                    if (focusModality.shouldShowFocusRing()) {
                      setFocusedBtnKey(`up-${item.id}`);
                    }
                  }}
                  onHoverIn={() => {
                    setHoveredBtnKey(`up-${item.id}`);
                  }}
                  onHoverOut={() => {
                    setHoveredBtnKey((prev) => (prev === `up-${item.id}` ? null : prev));
                  }}
                  onPress={() => {
                    moveItem(index, -1, item, "prev");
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
                    width: 28,
                    height: 28,
                    padding: 0,
                    margin: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredBtnKey === `up-${item.id}` && canMovePrev
                        ? schemeTokens.ramps.neutral.step3
                        : "transparent",
                    boxShadow: focusedBtnKey === `up-${item.id}` ? focusRingShadow : undefined,
                    color: schemeTokens.foregroundMuted,
                    opacity: canMovePrev ? 1 : 0.35,
                  }}
                  testId={testId !== undefined ? `${testId}-move-up-${item.id}` : undefined}
                  type="button"
                >
                  <Icon mirrorInRtl name={isHorizontal ? "chevron-left" : "chevron-up"} size={14} />
                </PressablePrimitive>

                <PressablePrimitive
                  ariaLabel={
                    isHorizontal
                      ? `Move ${item.label} ${isRtl ? "left" : "right"}`
                      : `Move ${item.label} down`
                  }
                  disabled={!canMoveNext}
                  onBlur={() => {
                    setFocusedBtnKey((prev) => (prev === `down-${item.id}` ? null : prev));
                  }}
                  onFocus={() => {
                    setFocusedItemId(item.id);
                    if (focusModality.shouldShowFocusRing()) {
                      setFocusedBtnKey(`down-${item.id}`);
                    }
                  }}
                  onHoverIn={() => {
                    setHoveredBtnKey(`down-${item.id}`);
                  }}
                  onHoverOut={() => {
                    setHoveredBtnKey((prev) => (prev === `down-${item.id}` ? null : prev));
                  }}
                  onPress={() => {
                    moveItem(index, 1, item, "next");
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
                    width: 28,
                    height: 28,
                    padding: 0,
                    margin: 0,
                    borderRadius: tokens.radii.sm,
                    borderWidth: 0,
                    outlineStyle: "none",
                    backgroundColor:
                      hoveredBtnKey === `down-${item.id}` && canMoveNext
                        ? schemeTokens.ramps.neutral.step3
                        : "transparent",
                    boxShadow: focusedBtnKey === `down-${item.id}` ? focusRingShadow : undefined,
                    color: schemeTokens.foregroundMuted,
                    opacity: canMoveNext ? 1 : 0.35,
                  }}
                  testId={testId !== undefined ? `${testId}-move-down-${item.id}` : undefined}
                  type="button"
                >
                  <Icon
                    mirrorInRtl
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
