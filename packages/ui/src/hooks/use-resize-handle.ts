import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { snapToGrid } from "@voloux/ui/core";
import { useVolouxConfig } from "@voloux/ui/surface";

import { safeReleasePointerCapture } from "../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../utils/safe-set-pointer-capture.js";
import { useTactileFeedback } from "./use-tactile-feedback.js";

interface ResizePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?: unknown;
}

interface ResizeKeyboardEvent {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
  readonly altKey?: boolean | undefined;
  readonly preventDefault?: (() => void) | undefined;
}

interface ResizeHandleOptions {
  readonly orientation: "horizontal" | "vertical";
  readonly size: number;
  readonly defaultSize: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly step?: number | undefined;
  readonly invertDelta?: boolean | undefined;
  readonly enabled?: boolean | undefined;
  readonly snapPoints?: readonly number[] | undefined;
  readonly formatHud?: ((size: number) => string) | undefined;
  readonly onSizeChange: (nextSize: number) => void;
  readonly onResizeEnd?: ((finalSize: number) => void) | undefined;
}

interface ResizeSession {
  readonly pointerId: number;
  readonly startCoord: number;
  readonly startSize: number;
  lastSize: number;
  lastSnapTarget: number | null;
  atBoundary: boolean;
}

const DEFAULT_KEYBOARD_STEP = 16;

function clampSize(value: number, minSize: number, maxSize: number): number {
  return Math.min(maxSize, Math.max(minSize, value));
}

export function useResizeHandle(options: ResizeHandleOptions): {
  readonly isResizing: boolean;
  readonly showHud: boolean;
  readonly hudLabel: string;
  readonly hitWidthPx: number;
  readonly handlers: {
    readonly onPointerDown: (event: ResizePointerEvent) => void;
    readonly onPointerMove: (event: ResizePointerEvent) => void;
    readonly onPointerUp: (event: ResizePointerEvent) => void;
    readonly onPointerCancel: (event: ResizePointerEvent) => void;
    readonly onLostPointerCapture: (event: ResizePointerEvent) => void;
    readonly onKeyDown: (event: ResizeKeyboardEvent) => void;
    readonly onDoubleClick: () => void;
  };
} {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const resizingConfig = config.interaction.resizing;
  const isEnabled = resizingConfig.enabled && (options.enabled ?? true);
  const hitWidthPx = resizingConfig.handleHitWidthPx;
  const snapToGridPx = resizingConfig.snapToGridPx;
  const doubleClickReset = resizingConfig.doubleClickReset;
  const showDimensionHud = resizingConfig.showDimensionHud;
  const baseStep = Math.max(1, options.step ?? DEFAULT_KEYBOARD_STEP);

  const isRtl = options.orientation === "horizontal" && config.layout.direction === "rtl";
  const invertSign = options.invertDelta === true ? -1 : 1;
  const rtlSign = isRtl ? -1 : 1;
  const deltaSign = invertSign * rtlSign;

  const [isResizing, setIsResizing] = useState(false);

  const sessionRef = useRef<ResizeSession | null>(null);
  const onSizeChangeRef = useRef(options.onSizeChange);
  const onResizeEndRef = useRef(options.onResizeEnd);

  useEffect(() => {
    onSizeChangeRef.current = options.onSizeChange;
    onResizeEndRef.current = options.onResizeEnd;
  }, [options.onResizeEnd, options.onSizeChange]);

  const onPointerDown = useCallback(
    (event: ResizePointerEvent): void => {
      if (!isEnabled) {
        return;
      }

      const startCoord = options.orientation === "horizontal" ? event.clientX : event.clientY;
      sessionRef.current = {
        pointerId: event.pointerId ?? 0,
        startCoord,
        startSize: options.size,
        lastSize: options.size,
        lastSnapTarget: null,
        atBoundary: options.size <= options.minSize || options.size >= options.maxSize,
      };
      safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);
      setIsResizing(true);
      tactile.trigger("dragStart");
    },
    [isEnabled, options.maxSize, options.minSize, options.orientation, options.size, tactile],
  );

  const onPointerMove = useCallback(
    (event: ResizePointerEvent): void => {
      const session = sessionRef.current;
      if (!isEnabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
        return;
      }

      const currentCoord = options.orientation === "horizontal" ? event.clientX : event.clientY;
      const rawNext = session.startSize + (currentCoord - session.startCoord) * deltaSign;
      const snapped = snapToGrid({
        value: rawNext,
        snapToGridPx: snapToGridPx > 0 ? snapToGridPx : undefined,
        snapPoints: options.snapPoints,
      });

      const clamped = clampSize(snapped.value, options.minSize, options.maxSize);
      const isAtBoundary = clamped <= options.minSize || clamped >= options.maxSize;

      if (isAtBoundary && !session.atBoundary) {
        session.atBoundary = true;
        tactile.trigger("boundary");
      } else if (!isAtBoundary) {
        session.atBoundary = false;
      }

      if (
        snapped.snapped &&
        snapped.snapTarget !== null &&
        snapped.snapTarget !== session.lastSnapTarget &&
        clamped === snapped.snapTarget
      ) {
        session.lastSnapTarget = snapped.snapTarget;
        tactile.trigger("snap");
      } else if (!snapped.snapped) {
        session.lastSnapTarget = null;
      }

      if (clamped !== session.lastSize) {
        session.lastSize = clamped;
        onSizeChangeRef.current(clamped);
      }
    },
    [
      deltaSign,
      isEnabled,
      options.maxSize,
      options.minSize,
      options.orientation,
      options.snapPoints,
      snapToGridPx,
      tactile,
    ],
  );

  const endResize = useCallback((event: ResizePointerEvent): void => {
    const session = sessionRef.current;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const finalSize = session.lastSize;
    sessionRef.current = null;
    safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    setIsResizing(false);
    onResizeEndRef.current?.(finalSize);
  }, []);

  const onKeyDown = useCallback(
    (event: ResizeKeyboardEvent): void => {
      if (!isEnabled) {
        return;
      }

      let stepAmount = baseStep;
      if (event.shiftKey === true) {
        stepAmount = baseStep * 4;
      } else if (event.altKey === true) {
        stepAmount = Math.max(1, Math.round(baseStep / 4));
      }

      let candidate: number | null = null;
      if (options.orientation === "horizontal") {
        if (event.key === "ArrowRight") {
          candidate = options.size + stepAmount * deltaSign;
        } else if (event.key === "ArrowLeft") {
          candidate = options.size - stepAmount * deltaSign;
        }
      } else if (event.key === "ArrowDown") {
        candidate = options.size + stepAmount * deltaSign;
      } else if (event.key === "ArrowUp") {
        candidate = options.size - stepAmount * deltaSign;
      }

      if (event.key === "Home") {
        candidate = options.minSize;
      } else if (event.key === "End") {
        candidate = options.maxSize;
      }

      if (candidate === null) {
        return;
      }

      event.preventDefault?.();
      const clamped = clampSize(candidate, options.minSize, options.maxSize);
      const hitBoundary =
        clamped <= options.minSize ||
        clamped >= options.maxSize ||
        candidate < options.minSize ||
        candidate > options.maxSize;

      if (hitBoundary) {
        tactile.trigger("boundary");
      } else {
        tactile.trigger("selection");
      }

      onSizeChangeRef.current(clamped);
      onResizeEndRef.current?.(clamped);
    },
    [
      baseStep,
      deltaSign,
      isEnabled,
      options.maxSize,
      options.minSize,
      options.orientation,
      options.size,
      tactile,
    ],
  );

  const onDoubleClick = useCallback((): void => {
    if (!isEnabled || !doubleClickReset) {
      return;
    }

    const resetSize = clampSize(options.defaultSize, options.minSize, options.maxSize);
    tactile.trigger("snap");
    onSizeChangeRef.current(resetSize);
    onResizeEndRef.current?.(resetSize);
  }, [doubleClickReset, isEnabled, options.defaultSize, options.maxSize, options.minSize, tactile]);

  const handlers = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp: endResize,
      onPointerCancel: endResize,
      onLostPointerCapture: endResize,
      onKeyDown,
      onDoubleClick,
    }),
    [endResize, onDoubleClick, onKeyDown, onPointerDown, onPointerMove],
  );

  const activeIsResizing = isEnabled && isResizing;
  const showHud = activeIsResizing && showDimensionHud;
  const hudLabel =
    options.formatHud !== undefined
      ? options.formatHud(options.size)
      : `${Math.round(options.size)}px`;

  return useMemo(
    () => ({ isResizing: activeIsResizing, showHud, hudLabel, hitWidthPx, handlers }),
    [activeIsResizing, handlers, hitWidthPx, hudLabel, showHud],
  );
}
