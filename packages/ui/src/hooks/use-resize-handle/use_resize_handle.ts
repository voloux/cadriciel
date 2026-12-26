import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DragOwnershipController } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxContext } from "@voloux/ui/surface";

import { ResizeHandleController } from "../../shared/controllers/resize_handle_controller.js";
import { useTactileFeedback } from "../use-tactile-feedback/index.js";

import type { ResizeHandleOptions } from "../../shared/types/resize_handle_options.js";
import type { ResizeHandleResult } from "../../shared/types/resize_handle_result.js";
import type { ResizeKeyboardEvent } from "../../shared/types/resize_keyboard_event.js";
import type { ResizePointerEvent } from "../../shared/types/resize_pointer_event.js";

export function useResizeHandle(options: ResizeHandleOptions): ResizeHandleResult {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const resizingConfig = config.interaction.resizing;
  const isEnabled = resizingConfig.enabled && (options.enabled ?? true);
  const hitWidthPx = resizingConfig.handleHitWidthPx;
  const snapToGridPx = resizingConfig.snapToGridPx;
  const doubleClickReset = resizingConfig.doubleClickReset;
  const showDimensionHud = resizingConfig.showDimensionHud;
  const baseStep = Math.max(1, options.step ?? ResizeHandleController.DEFAULT_KEYBOARD_STEP);

  const context = useVolouxContext();
  const direction = options.direction ?? context.direction;
  const isRtl = options.orientation === "horizontal" && direction === "rtl";
  const invertSign = options.invertDelta === true ? -1 : 1;
  const rtlSign = isRtl ? -1 : 1;
  const deltaSign = invertSign * rtlSign;

  const [isResizing, setIsResizing] = useState(false);

  const controllerRef = useRef<ResizeHandleController | null>(null);
  const onSizeChangeRef = useRef(options.onSizeChange);
  const onResizeEndRef = useRef(options.onResizeEnd);

  const getController = useCallback((): ResizeHandleController => {
    controllerRef.current ??= new ResizeHandleController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    onSizeChangeRef.current = options.onSizeChange;
    onResizeEndRef.current = options.onResizeEnd;
  }, [options.onResizeEnd, options.onSizeChange]);

  // A panel that closes while it is resized would go on with the next mouse that moves over it.
  useEffect(() => {
    if (!isEnabled) {
      controllerRef.current?.cancel(setIsResizing);
    }
  }, [isEnabled]);

  const onPointerDown = useCallback(
    (event: ResizePointerEvent): void => {
      getController().handlePointerDown(event, {
        enabled: isEnabled,
        orientation: options.orientation,
        size: options.size,
        minSize: options.minSize,
        maxSize: options.maxSize,
        onResizingChange: setIsResizing,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
      });
    },
    [
      getController,
      isEnabled,
      options.maxSize,
      options.minSize,
      options.orientation,
      options.size,
      tactile,
    ],
  );

  const endResize = useCallback(
    (event: ResizePointerEvent): void => {
      getController().handlePointerEnd(event, setIsResizing, onResizeEndRef.current);
    },
    [getController],
  );

  const onPointerMove = useCallback(
    (event: ResizePointerEvent): void => {
      if (DragOwnershipController.isReleased(event)) {
        endResize(event);
        return;
      }
      getController().handlePointerMove(event, {
        enabled: isEnabled,
        orientation: options.orientation,
        deltaSign,
        snapToGridPx,
        snapPoints: options.snapPoints,
        minSize: options.minSize,
        maxSize: options.maxSize,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onSizeChange: (nextSize) => {
          onSizeChangeRef.current(nextSize);
        },
      });
    },
    [
      deltaSign,
      endResize,
      getController,
      isEnabled,
      options.maxSize,
      options.minSize,
      options.orientation,
      options.snapPoints,
      snapToGridPx,
      tactile,
    ],
  );

  const onKeyDown = useCallback(
    (event: ResizeKeyboardEvent): void => {
      getController().handleKeyDown(event, {
        enabled: isEnabled,
        orientation: options.orientation,
        size: options.size,
        minSize: options.minSize,
        maxSize: options.maxSize,
        baseStep,
        deltaSign,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onSizeChange: (nextSize) => {
          onSizeChangeRef.current(nextSize);
        },
        onResizeEnd: onResizeEndRef.current,
      });
    },
    [
      baseStep,
      deltaSign,
      getController,
      isEnabled,
      options.maxSize,
      options.minSize,
      options.orientation,
      options.size,
      tactile,
    ],
  );

  const onDoubleClick = useCallback((): void => {
    getController().handleDoubleClick({
      enabled: isEnabled,
      doubleClickReset,
      defaultSize: options.defaultSize,
      minSize: options.minSize,
      maxSize: options.maxSize,
      onHaptic: (hapticEvent) => {
        tactile.trigger(hapticEvent);
      },
      onSizeChange: (nextSize) => {
        onSizeChangeRef.current(nextSize);
      },
      onResizeEnd: onResizeEndRef.current,
    });
  }, [
    doubleClickReset,
    getController,
    isEnabled,
    options.defaultSize,
    options.maxSize,
    options.minSize,
    tactile,
  ]);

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
  const hudLabel = ResizeHandleController.formatHudLabel(options.size, options.formatHud);

  return useMemo(
    () => ({ isResizing: activeIsResizing, showHud, hudLabel, hitWidthPx, handlers }),
    [activeIsResizing, handlers, hitWidthPx, hudLabel, showHud],
  );
}
