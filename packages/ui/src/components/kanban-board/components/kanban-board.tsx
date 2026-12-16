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

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { KanbanBoardProps } from "../types/kanban-board-props.js";
import type { KanbanCard } from "../types/kanban-card.js";

interface KanbanKeyEvent {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface KanbanPointerEvent {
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

interface KanbanDragState {
  readonly card: KanbanCard;
  readonly fromColumnId: string;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: KanbanPointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}

interface KanbanColumnDragState {
  readonly columnId: string;
  readonly columnTitle: string;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: KanbanPointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}

interface KanbanDropTarget {
  readonly columnId: string;
  /** The `toIndex` reported to `onMoveCard`: the card's index once it has been moved. */
  readonly index: number;
  /** Index (in the column as currently rendered) of the card the drop lands in front of. */
  readonly beforeIndex: number;
}

interface KanbanPendingFocus {
  readonly kind: "card" | "column";
  readonly id: string;
  readonly part: "card" | "prev" | "next";
  readonly sourceColumns: KanbanBoardProps["columns"];
  readonly requestedAt: number;
}

const PENDING_FOCUS_TTL_MS = 1000;

function applyHorizontalEdgeScroll(node: unknown, deltaX: number): void {
  if (
    deltaX !== 0 &&
    typeof node === "object" &&
    node !== null &&
    "scrollLeft" in node &&
    typeof node.scrollLeft === "number"
  ) {
    Reflect.set(node, "scrollLeft", node.scrollLeft + deltaX);
  }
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
  const { columns, onMoveCard, onMoveColumn, ariaLabel, id, testId, style, ref } = props;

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
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<KanbanDropTarget | null>(null);
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [columnDropIndex, setColumnDropIndex] = useState<number | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const [hoveredBtnKey, setHoveredBtnKey] = useState<string | null>(null);
  const [focusedBtnKey, setFocusedBtnKey] = useState<string | null>(null);
  const [focusRingCardId, setFocusRingCardId] = useState<string | null>(null);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const dragRef = useRef<KanbanDragState | null>(null);
  const dropTargetRef = useRef<KanbanDropTarget | null>(null);
  const columnDragRef = useRef<KanbanColumnDragState | null>(null);
  const columnDropIndexRef = useRef<number | null>(null);
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boardElementRef = useRef<unknown>(null);
  const columnRefs = useRef<Map<string, unknown>>(new Map());
  const cardRefs = useRef<Map<string, unknown>>(new Map());
  const columnHeaderRefs = useRef<Map<string, unknown>>(new Map());
  const buttonRefs = useRef<Map<string, unknown>>(new Map());
  const pendingFocusRef = useRef<KanbanPendingFocus | null>(null);

  // Keyboard and button moves re-insert (or, across columns, remount) the moved element,
  // which drops DOM focus. Hand focus back to it so the next key press keeps working.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending === null) {
      return;
    }
    if (Date.now() - pending.requestedAt > PENDING_FOCUS_TTL_MS) {
      pendingFocusRef.current = null;
      return;
    }
    if (pending.sourceColumns === columns) {
      // The owner has not applied the move yet.
      return;
    }
    pendingFocusRef.current = null;
    if (pending.kind === "column") {
      focusDomElement(columnHeaderRefs.current.get(pending.id));
      return;
    }
    const columnIndex = columns.findIndex((col) =>
      col.cards.some((card) => card.id === pending.id),
    );
    if (columnIndex === -1) {
      return;
    }
    const canUseButton =
      (pending.part === "prev" && columnIndex > 0) ||
      (pending.part === "next" && columnIndex < columns.length - 1);
    focusDomElement(
      canUseButton
        ? buttonRefs.current.get(`${pending.part}-${pending.id}`)
        : cardRefs.current.get(pending.id),
    );
  });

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

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const moveCardByDelta = useCallback(
    (
      card: KanbanCard,
      columnIndex: number,
      delta: -1 | 1,
      focusPart: "card" | "prev" | "next" = "card",
    ): void => {
      const fromColumn = columns[columnIndex];
      const toColumn = columns[columnIndex + delta];
      if (fromColumn === undefined || toColumn === undefined) {
        return;
      }
      pendingFocusRef.current = {
        kind: "card",
        id: card.id,
        part: focusPart,
        sourceColumns: columns,
        requestedAt: Date.now(),
      };
      tactile.trigger("snap");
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
    [columns, tactile, onMoveCard],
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
      pendingFocusRef.current = {
        kind: "card",
        id: card.id,
        part: "card",
        sourceColumns: columns,
        requestedAt: Date.now(),
      };
      tactile.trigger("snap");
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
    [columns, tactile, onMoveCard],
  );

  // `index` follows the `onMoveCard` contract shared with the keyboard path: the card's index
  // once moved (within its own column that is the index after it has been taken out). The
  // dragged card's own translated box is never measured.
  const resolveDropTarget = useCallback(
    (clientX: number, clientY: number, drag: KanbanDragState): KanbanDropTarget | null => {
      for (const column of columns) {
        const colRect = readNodeRect(columnRefs.current.get(column.id));
        if (colRect === null) {
          continue;
        }
        if (clientX >= colRect.left && clientX <= colRect.right) {
          let slot = 0;
          for (const card of column.cards) {
            if (card.id === drag.card.id) {
              continue;
            }
            const cardRect = readNodeRect(cardRefs.current.get(card.id));
            if (cardRect !== null && (cardRect.top + cardRect.bottom) / 2 < clientY) {
              slot += 1;
            }
          }
          const isSameColumn = column.id === drag.fromColumnId;
          return {
            columnId: column.id,
            index: slot,
            beforeIndex: isSameColumn && slot >= drag.fromIndex ? slot + 1 : slot,
          };
        }
      }
      return null;
    },
    [columns],
  );

  // Final index of the dragged column: the number of other columns in front of the pointer.
  const resolveColumnDropIndex = useCallback(
    (clientX: number, fromIndex: number): number => {
      let slot = 0;
      let measured = false;
      for (let index = 0; index < columns.length; index += 1) {
        const col = columns[index];
        if (col === undefined || index === fromIndex) {
          continue;
        }
        const rect = readNodeRect(columnRefs.current.get(col.id));
        if (rect === null) {
          continue;
        }
        measured = true;
        const midpoint = (rect.left + rect.right) / 2;
        if (isRtl ? midpoint > clientX : midpoint < clientX) {
          slot += 1;
        }
      }
      return measured ? slot : fromIndex;
    },
    [columns, isRtl],
  );

  const triggerBoardEdgeAutoscroll = useCallback(
    (clientX: number): void => {
      if (autoScrollEdgePx <= 0) {
        return;
      }
      const boardRect = readNodeRect(boardElementRef.current);
      if (boardRect === null) {
        return;
      }
      const deltaX = computeEdgeAutoscroll({
        pointerPos: clientX,
        containerStart: boardRect.left,
        containerEnd: boardRect.right,
        edgePx: autoScrollEdgePx,
      });
      if (deltaX !== 0) {
        applyHorizontalEdgeScroll(boardElementRef.current, deltaX);
      }
    },
    [autoScrollEdgePx],
  );

  const handleCardPointerDown = useCallback(
    (event: KanbanPointerEvent, card: KanbanCard, columnId: string, cardIndex: number): void => {
      // Capturing the pointer on the card would swallow the click of its own move buttons.
      if (!dndEnabled || event.button !== 0 || isNestedInteractiveEvent(event)) {
        return;
      }
      clearTouchTimer();
      const isTouchPending = event.pointerType === "touch" && touchLongPressToDrag;
      if (!isTouchPending) {
        safeSetPointerCapture(event.currentTarget, event.pointerId);
      }
      const nextDrag: KanbanDragState = {
        card,
        fromColumnId: columnId,
        fromIndex: cardIndex,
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
            setDraggingCardId(nextDrag.card.id);
            tactile.trigger("dragStart");
          }
        }, longPressDelayMs);
      }
    },
    [clearTouchTimer, dndEnabled, longPressDelayMs, tactile, touchLongPressToDrag],
  );

  const handleCardPointerMove = useCallback(
    (event: KanbanPointerEvent): void => {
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
        setDraggingCardId(drag.card.id);
        tactile.trigger("dragStart");
      }
      const cardNode = cardRefs.current.get(drag.card.id);
      const tilt = Math.max(-3, Math.min(3, dx * 0.03));
      const dragTransform = reducedMotion
        ? `translate3d(${String(dx)}px, ${String(dy)}px, 0)`
        : `translate3d(${String(dx)}px, ${String(dy)}px, 0) scale(1.03) rotate(${tilt.toFixed(2)}deg)`;
      applyDragStyle(cardNode, dragTransform, "none");
      triggerBoardEdgeAutoscroll(event.clientX);

      const nextTarget = resolveDropTarget(event.clientX, event.clientY, drag);
      const prevTarget = dropTargetRef.current;
      if (
        prevTarget?.columnId !== nextTarget?.columnId ||
        prevTarget?.index !== nextTarget?.index
      ) {
        dropTargetRef.current = nextTarget;
        setDropTarget(nextTarget);
        tactile.trigger("dragMove");
      }
    },
    [
      activationDistancePx,
      clearTouchTimer,
      reducedMotion,
      resolveDropTarget,
      tactile,
      triggerBoardEdgeAutoscroll,
    ],
  );

  const clearDragState = useCallback(
    (event?: KanbanPointerEvent): void => {
      clearTouchTimer();
      const drag = dragRef.current;
      try {
        safeReleasePointerCapture(event?.currentTarget ?? drag?.target, drag?.pointerId);
      } finally {
        if (drag !== null) {
          const cardNode = cardRefs.current.get(drag.card.id);
          applyDragStyle(cardNode, "", reducedMotion ? "none" : DRAG_SETTLE_TRANSITION);
        }
        dragRef.current = null;
        dropTargetRef.current = null;
        setDraggingCardId(null);
        setDropTarget(null);
      }
    },
    [clearTouchTimer, reducedMotion],
  );

  const handleCardPointerUp = useCallback(
    (event: KanbanPointerEvent): void => {
      const drag = dragRef.current;
      if (drag === null) {
        return;
      }
      const target = drag.active ? resolveDropTarget(event.clientX, event.clientY, drag) : null;
      clearDragState(event);
      if (
        target !== null &&
        (target.columnId !== drag.fromColumnId || target.index !== drag.fromIndex)
      ) {
        tactile.trigger("snap");
        const fromTitle = columns.find((col) => col.id === drag.fromColumnId)?.title;
        const toTitle = columns.find((col) => col.id === target.columnId)?.title;
        if (fromTitle === undefined || toTitle === undefined) {
          setAnnouncement(`Moved "${drag.card.title}"`);
        } else if (target.columnId === drag.fromColumnId) {
          setAnnouncement(
            `Moved "${drag.card.title}" to position ${String(target.index + 1)} in ${toTitle}`,
          );
        } else {
          setAnnouncement(`Moved "${drag.card.title}" from ${fromTitle} to ${toTitle}`);
        }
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
    [clearDragState, columns, tactile, onMoveCard, resolveDropTarget],
  );

  const clearColumnDragState = useCallback(
    (event?: KanbanPointerEvent): void => {
      clearTouchTimer();
      const drag = columnDragRef.current;
      try {
        safeReleasePointerCapture(event?.currentTarget ?? drag?.target, drag?.pointerId);
      } finally {
        if (drag !== null) {
          const colNode = columnRefs.current.get(drag.columnId);
          applyDragStyle(colNode, "", reducedMotion ? "none" : DRAG_SETTLE_TRANSITION);
        }
        columnDragRef.current = null;
        columnDropIndexRef.current = null;
        setDraggingColumnId(null);
        setColumnDropIndex(null);
      }
    },
    [clearTouchTimer, reducedMotion],
  );

  const handleColumnPointerDown = useCallback(
    (
      event: KanbanPointerEvent,
      columnId: string,
      columnTitle: string,
      columnIndex: number,
    ): void => {
      if (!dndEnabled || onMoveColumn === undefined || event.button !== 0) {
        return;
      }
      clearTouchTimer();
      const isTouchPending = event.pointerType === "touch" && touchLongPressToDrag;
      if (!isTouchPending) {
        safeSetPointerCapture(event.currentTarget, event.pointerId);
      }
      const nextDrag: KanbanColumnDragState = {
        columnId,
        columnTitle,
        fromIndex: columnIndex,
        startX: event.clientX,
        startY: event.clientY,
        pointerId: event.pointerId,
        target: event.currentTarget,
        isTouchPending,
        touchReady: !isTouchPending,
        active: false,
      };
      columnDragRef.current = nextDrag;

      if (isTouchPending) {
        touchTimerRef.current = setTimeout(() => {
          touchTimerRef.current = null;
          if (columnDragRef.current === nextDrag) {
            nextDrag.touchReady = true;
            nextDrag.active = true;
            safeSetPointerCapture(nextDrag.target, nextDrag.pointerId);
            setDraggingColumnId(nextDrag.columnId);
            tactile.trigger("dragStart");
          }
        }, longPressDelayMs);
      }
    },
    [clearTouchTimer, dndEnabled, longPressDelayMs, onMoveColumn, tactile, touchLongPressToDrag],
  );

  const handleColumnPointerMove = useCallback(
    (event: KanbanPointerEvent): void => {
      const drag = columnDragRef.current;
      if (drag === null) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const dist = Math.hypot(dx, dy);

      if (drag.isTouchPending && !drag.touchReady) {
        if (dist >= Math.max(4, activationDistancePx)) {
          clearTouchTimer();
          columnDragRef.current = null;
        }
        return;
      }

      if (!drag.active && dist < activationDistancePx) {
        return;
      }
      if (!drag.active) {
        drag.active = true;
        setDraggingColumnId(drag.columnId);
        tactile.trigger("dragStart");
      }

      const colNode = columnRefs.current.get(drag.columnId);
      applyDragStyle(colNode, `translate3d(${String(dx)}px, 0, 0)`, "none");
      triggerBoardEdgeAutoscroll(event.clientX);

      const nextIndex = resolveColumnDropIndex(event.clientX, drag.fromIndex);
      if (columnDropIndexRef.current !== nextIndex) {
        columnDropIndexRef.current = nextIndex;
        setColumnDropIndex(nextIndex);
        tactile.trigger("dragMove");
      }
    },
    [
      activationDistancePx,
      clearTouchTimer,
      resolveColumnDropIndex,
      tactile,
      triggerBoardEdgeAutoscroll,
    ],
  );

  const handleColumnPointerUp = useCallback(
    (event: KanbanPointerEvent): void => {
      const drag = columnDragRef.current;
      if (drag === null) {
        return;
      }
      const targetIndex = drag.active
        ? resolveColumnDropIndex(event.clientX, drag.fromIndex)
        : drag.fromIndex;
      clearColumnDragState(event);
      if (targetIndex !== drag.fromIndex && onMoveColumn !== undefined) {
        tactile.trigger("snap");
        setAnnouncement(
          `Moved column "${drag.columnTitle}" to position ${String(targetIndex + 1)} of ${String(columns.length)}`,
        );
        onMoveColumn(drag.columnId, targetIndex);
      }
    },
    [clearColumnDragState, columns.length, onMoveColumn, resolveColumnDropIndex, tactile],
  );

  const handleColumnHeaderKeyDown = useCallback(
    (event: KanbanKeyEvent, columnId: string, columnTitle: string, columnIndex: number): void => {
      if (event.key === "Escape" && columnDragRef.current !== null) {
        event.preventDefault();
        event.stopPropagation();
        clearColumnDragState();
        tactile.trigger("selection");
        setAnnouncement("Column reorder cancelled");
        return;
      }
      if (onMoveColumn === undefined || event.altKey !== true) {
        return;
      }
      let delta: -1 | 1 | 0 = 0;
      if (event.key === "ArrowLeft") {
        delta = isRtl ? 1 : -1;
      } else if (event.key === "ArrowRight") {
        delta = isRtl ? -1 : 1;
      }
      if (delta === 0) {
        return;
      }
      const targetIndex = columnIndex + delta;
      if (targetIndex < 0 || targetIndex >= columns.length) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      pendingFocusRef.current = {
        kind: "column",
        id: columnId,
        part: "card",
        sourceColumns: columns,
        requestedAt: Date.now(),
      };
      tactile.trigger("snap");
      setAnnouncement(
        `Moved column "${columnTitle}" to position ${String(targetIndex + 1)} of ${String(columns.length)}`,
      );
      onMoveColumn(columnId, targetIndex);
    },
    [clearColumnDragState, columns, isRtl, onMoveColumn, tactile],
  );

  useEffect(() => {
    if (
      (draggingCardId === null && draggingColumnId === null) ||
      typeof globalThis.addEventListener !== "function"
    ) {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (dragRef.current !== null) {
          clearDragState();
        }
        if (columnDragRef.current !== null) {
          clearColumnDragState();
        }
        tactile.trigger("selection");
        setAnnouncement("Drag cancelled");
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [clearColumnDragState, clearDragState, draggingCardId, draggingColumnId, tactile]);

  const handleCardKeyDown = useCallback(
    (event: KanbanKeyEvent, card: KanbanCard, columnIndex: number, cardIndex: number): void => {
      if (event.key === "Escape" && dragRef.current !== null) {
        event.preventDefault();
        event.stopPropagation();
        clearDragState();
        tactile.trigger("selection");
        setAnnouncement("Drag cancelled");
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        moveCardByDelta(card, columnIndex, isRtl ? 1 : -1);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        moveCardByDelta(card, columnIndex, isRtl ? -1 : 1);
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
    [clearDragState, isRtl, moveCardByDelta, moveCardWithinColumn, tactile],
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
          (dropTarget !== null && dropTarget.columnId === column.id) ||
          (columnDropIndex === columnIndex &&
            draggingColumnId !== null &&
            draggingColumnId !== column.id);
        const isDraggingColumn = draggingColumnId === column.id;
        const canReorderColumn = dndEnabled && onMoveColumn !== undefined;
        let columnHeaderCursor: PrimitiveStyle["cursor"] | undefined;
        if (canReorderColumn) {
          columnHeaderCursor = isDraggingColumn ? "grabbing" : "grab";
        }

        return (
          <SurfaceFrame
            emphasis="soft"
            key={column.id}
            radius={tokens.radii.lg}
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
              minWidth: 260,
              flexGrow: 1,
              flexShrink: 0,
              padding: tokens.spacing["3"] ?? 12,
              boxSizing: "border-box",
              opacity: isDraggingColumn ? 0.9 : 1,
              position: isDraggingColumn ? "relative" : undefined,
              zIndex: isDraggingColumn ? 6 : undefined,
              backgroundColor: isColumnDropTarget ? schemeTokens.ramps.brand.step2 : undefined,
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            testID={testId !== undefined ? `${testId}-column-${column.id}` : undefined}
            tier={isDraggingColumn ? "overlay" : "recessed"}
            tone={isColumnDropTarget ? "brand" : "neutral"}
          >
            <Box
              onKeyDown={(event) => {
                handleColumnHeaderKeyDown(event, column.id, column.title, columnIndex);
              }}
              onLostPointerCapture={canReorderColumn ? clearColumnDragState : undefined}
              onPointerCancel={canReorderColumn ? clearColumnDragState : undefined}
              onPointerDown={
                canReorderColumn
                  ? (event) => {
                      handleColumnPointerDown(event, column.id, column.title, columnIndex);
                    }
                  : undefined
              }
              onPointerMove={canReorderColumn ? handleColumnPointerMove : undefined}
              onPointerUp={canReorderColumn ? handleColumnPointerUp : undefined}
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
                  radius={tokens.radii.full}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    paddingInline: 8,
                    height: 20,
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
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
                  <Icon name="exclamation-triangle" size={12} />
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
                  dropTarget.beforeIndex === cardIndex &&
                  draggingCardId !== card.id;
                const shouldShiftSibling =
                  !isDragging &&
                  !reducedMotion &&
                  dropTarget !== null &&
                  dropTarget.columnId === column.id &&
                  cardIndex >= dropTarget.beforeIndex;

                const isCardActive = hoveredCardId === card.id || focusedCardId === card.id;

                let cardDropStyle: PrimitiveStyle = {};
                if (isDropBefore) {
                  if (dropPreviewStyle === "line") {
                    cardDropStyle = {
                      borderWidth: 0,
                      borderTopWidth: 2,
                      borderTopColor: schemeTokens.ramps.brand.step9,
                      borderStyle: "solid",
                      paddingTop: 4,
                    };
                  } else if (dropPreviewStyle === "ghost") {
                    cardDropStyle = {
                      backgroundColor: schemeTokens.ramps.brand.step3,
                      borderRadius: tokens.radii.md,
                      paddingTop: 4,
                    };
                  } else {
                    cardDropStyle = {
                      borderWidth: 1,
                      borderStyle: "dashed",
                      borderColor: schemeTokens.ramps.brand.step8,
                      borderRadius: tokens.radii.md,
                      backgroundColor: schemeTokens.ramps.brand.step2,
                      paddingTop: 4,
                    };
                  }
                }

                let cardTouchAction = "auto";
                if (dndEnabled) {
                  cardTouchAction = isDragging || !touchLongPressToDrag ? "none" : "pan-y";
                }
                let cardCursor: PrimitiveStyle["cursor"] | undefined;
                if (dndEnabled) {
                  cardCursor = isDragging ? "grabbing" : "grab";
                }

                return (
                  <Box
                    as="li"
                    key={card.id}
                    onBlur={() => {
                      setFocusedCardId((prev) => (prev === card.id ? null : prev));
                      setFocusRingCardId((prev) => (prev === card.id ? null : prev));
                    }}
                    onFocus={() => {
                      setFocusedCardId(card.id);
                      if (focusModality.shouldShowFocusRing()) {
                        setFocusRingCardId(card.id);
                      }
                    }}
                    onKeyDown={(event) => {
                      handleCardKeyDown(event, card, columnIndex, cardIndex);
                    }}
                    onLostPointerCapture={clearDragState}
                    onPointerCancel={clearDragState}
                    onPointerDown={(event) => {
                      handleCardPointerDown(event, card, column.id, cardIndex);
                    }}
                    onPointerEnter={() => {
                      setHoveredCardId(card.id);
                    }}
                    onPointerLeave={() => {
                      setHoveredCardId((prev) => (prev === card.id ? null : prev));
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
                      outlineStyle: "none",
                      cursor: cardCursor,
                      touchAction: cardTouchAction,
                      position: isDragging ? "relative" : undefined,
                      zIndex: isDragging ? 5 : undefined,
                      transform: shouldShiftSibling ? "translateY(6px)" : undefined,
                      transition: isDragging || reducedMotion ? undefined : DRAG_SETTLE_TRANSITION,
                      ...cardDropStyle,
                    }}
                    tabIndex={0}
                    testId={testId !== undefined ? `${testId}-card-${card.id}` : undefined}
                  >
                    <SurfaceFrame
                      emphasis="outline"
                      focused={focusRingCardId === card.id && focusedBtnKey === null}
                      radius={tokens.radii.md}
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
                            gap: 2,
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
                              setFocusedBtnKey((prev) =>
                                prev === `left-${card.id}` ? null : prev,
                              );
                            }}
                            onFocus={() => {
                              setFocusedCardId(card.id);
                              if (focusModality.shouldShowFocusRing()) {
                                setFocusedBtnKey(`left-${card.id}`);
                              }
                            }}
                            onHoverIn={() => {
                              setHoveredBtnKey(`left-${card.id}`);
                            }}
                            onHoverOut={() => {
                              setHoveredBtnKey((prev) =>
                                prev === `left-${card.id}` ? null : prev,
                              );
                            }}
                            onPress={() => {
                              moveCardByDelta(card, columnIndex, -1, "prev");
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
                              width: 24,
                              height: 24,
                              padding: 0,
                              margin: 0,
                              borderRadius: tokens.radii.sm,
                              borderWidth: 0,
                              outlineStyle: "none",
                              backgroundColor:
                                hoveredBtnKey === `left-${card.id}` && canMoveLeft
                                  ? schemeTokens.ramps.neutral.step3
                                  : "transparent",
                              boxShadow:
                                focusedBtnKey === `left-${card.id}` ? focusRingShadow : undefined,
                              color: schemeTokens.foregroundMuted,
                              opacity: canMoveLeft ? 1 : 0.35,
                            }}
                            testId={
                              testId !== undefined ? `${testId}-move-left-${card.id}` : undefined
                            }
                            type="button"
                          >
                            <Icon mirrorInRtl name="chevron-left" size={14} />
                          </PressablePrimitive>

                          <PressablePrimitive
                            ariaLabel={`Move ${card.title} ${isRtl ? "left" : "right"}`}
                            disabled={!canMoveRight}
                            onBlur={() => {
                              setFocusedBtnKey((prev) =>
                                prev === `right-${card.id}` ? null : prev,
                              );
                            }}
                            onFocus={() => {
                              setFocusedCardId(card.id);
                              if (focusModality.shouldShowFocusRing()) {
                                setFocusedBtnKey(`right-${card.id}`);
                              }
                            }}
                            onHoverIn={() => {
                              setHoveredBtnKey(`right-${card.id}`);
                            }}
                            onHoverOut={() => {
                              setHoveredBtnKey((prev) =>
                                prev === `right-${card.id}` ? null : prev,
                              );
                            }}
                            onPress={() => {
                              moveCardByDelta(card, columnIndex, 1, "next");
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
                              width: 24,
                              height: 24,
                              padding: 0,
                              margin: 0,
                              borderRadius: tokens.radii.sm,
                              borderWidth: 0,
                              outlineStyle: "none",
                              backgroundColor:
                                hoveredBtnKey === `right-${card.id}` && canMoveRight
                                  ? schemeTokens.ramps.neutral.step3
                                  : "transparent",
                              boxShadow:
                                focusedBtnKey === `right-${card.id}` ? focusRingShadow : undefined,
                              color: schemeTokens.foregroundMuted,
                              opacity: canMoveRight ? 1 : 0.35,
                            }}
                            testId={
                              testId !== undefined ? `${testId}-move-right-${card.id}` : undefined
                            }
                            type="button"
                          >
                            <Icon mirrorInRtl name="chevron-right" size={14} />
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
