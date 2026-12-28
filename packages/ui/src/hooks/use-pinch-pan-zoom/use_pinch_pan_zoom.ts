import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useDragSpring } from "@voloux/ui/motion";
import { useVolouxConfig } from "@voloux/ui/surface";

import { PinchPanZoomController } from "../../shared/controllers/pinch_pan_zoom_controller.js";
import { useTactileFeedback } from "../use-tactile-feedback/index.js";

import type { PinchPanPointerEvent } from "../../shared/types/pinch_pan_pointer_event.js";
import type { PinchPanWheelEvent } from "../../shared/types/pinch_pan_wheel_event.js";
import type { PinchPanZoomOptions } from "../../shared/types/pinch_pan_zoom_options.js";
import type { PinchPanZoomResult } from "../../shared/types/pinch_pan_zoom_result.js";

export function usePinchPanZoom(options: PinchPanZoomOptions): PinchPanZoomResult {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && gesturesConfig.pinchZoom && (options.enabled ?? true);
  const minZoom = options.minZoom ?? PinchPanZoomController.DEFAULT_MIN_ZOOM;
  const maxZoom = Math.max(minZoom, options.maxZoom ?? PinchPanZoomController.DEFAULT_MAX_ZOOM);
  const doubleTapWindowMs = Math.max(0, gesturesConfig.doubleTapWindowMs);
  const rubberBand = gesturesConfig.rubberBand;

  const [isPanning, setIsPanning] = useState(false);
  const [isPinching, setIsPinching] = useState(false);

  const controllerRef = useRef<PinchPanZoomController | null>(null);
  const onZoomChangeRef = useRef(options.onZoomChange);
  const onPanChangeRef = useRef(options.onPanChange);
  const onDoubleTapRef = useRef(options.onDoubleTap);
  const limitPanRef = useRef(options.limitPan);
  const snapZoomRef = useRef(options.snapZoom);

  const getController = useCallback((): PinchPanZoomController => {
    controllerRef.current ??= new PinchPanZoomController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    getController().syncTransform(options.zoom, options.panX, options.panY);
    onZoomChangeRef.current = options.onZoomChange;
    onPanChangeRef.current = options.onPanChange;
    onDoubleTapRef.current = options.onDoubleTap;
    limitPanRef.current = options.limitPan;
    snapZoomRef.current = options.snapZoom;
  }, [
    getController,
    options.limitPan,
    options.onDoubleTap,
    options.onPanChange,
    options.onZoomChange,
    options.panX,
    options.panY,
    options.snapZoom,
    options.zoom,
  ]);

  const panXSpring = useDragSpring({
    tier: "standard",
    onUpdate: (nextX) => {
      const controller = getController();
      controller.setPanX(nextX);
      if (controller.isReleasingInertia()) {
        onPanChangeRef.current(nextX, controller.getPanY(), controller.getZoom());
      }
    },
    onSettle: () => {
      getController().setReleasingInertia(false);
    },
  });

  const panYSpring = useDragSpring({
    tier: "standard",
    onUpdate: (nextY) => {
      const controller = getController();
      controller.setPanY(nextY);
      if (controller.isReleasingInertia()) {
        onPanChangeRef.current(controller.getPanX(), nextY, controller.getZoom());
      }
    },
    onSettle: () => {
      getController().setReleasingInertia(false);
    },
  });

  const startSprings = useCallback(
    (panX: number, panY: number): void => {
      panXSpring.start(panX);
      panYSpring.start(panY);
    },
    [panXSpring, panYSpring],
  );

  const onPointerDown = useCallback(
    (event: PinchPanPointerEvent): void => {
      getController().handlePointerDown(event, {
        enabled: isEnabled,
        cancelSprings: () => {
          panXSpring.cancel();
          panYSpring.cancel();
        },
        startSprings,
        onPanningChange: setIsPanning,
        onPinchingChange: setIsPinching,
      });
    },
    [getController, isEnabled, panXSpring, panYSpring, startSprings],
  );

  const onPointerMove = useCallback(
    (event: PinchPanPointerEvent): void => {
      getController().handlePointerMove(event, {
        enabled: isEnabled,
        minZoom,
        maxZoom,
        limitPan: limitPanRef.current,
        snapZoom: snapZoomRef.current,
        moveSprings: (nextX, nextY, nowMs) => {
          panXSpring.move(nextX, nowMs);
          panYSpring.move(nextY, nowMs);
        },
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onZoomChange: onZoomChangeRef.current,
        onPanChange: onPanChangeRef.current,
      });
    },
    [getController, isEnabled, maxZoom, minZoom, panXSpring, panYSpring, tactile],
  );

  const releasePointer = useCallback(
    (event: PinchPanPointerEvent, isCanceled: boolean): void => {
      getController().handlePointerRelease(event, isCanceled, {
        minZoom,
        maxZoom,
        doubleTapWindowMs,
        rubberBand,
        limitPan: limitPanRef.current,
        startSprings,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onZoomChange: onZoomChangeRef.current,
        onPanChange: onPanChangeRef.current,
        onDoubleTap: onDoubleTapRef.current,
        onPinchingChange: setIsPinching,
        onPanningChange: setIsPanning,
        getVelocities: () => ({ x: panXSpring.getVelocity(), y: panYSpring.getVelocity() }),
        releaseSprings: (targetX, velocityX, targetY, velocityY) => {
          panXSpring.release(targetX, velocityX);
          panYSpring.release(targetY, velocityY);
        },
      });
    },
    [
      doubleTapWindowMs,
      getController,
      maxZoom,
      minZoom,
      panXSpring,
      panYSpring,
      rubberBand,
      startSprings,
      tactile,
    ],
  );

  const onPointerUp = useCallback(
    (event: PinchPanPointerEvent): void => {
      releasePointer(event, false);
    },
    [releasePointer],
  );

  const onPointerCancel = useCallback(
    (event: PinchPanPointerEvent): void => {
      releasePointer(event, true);
    },
    [releasePointer],
  );

  const onWheel = useCallback(
    (event: PinchPanWheelEvent): void => {
      getController().handleWheel(event, {
        enabled: isEnabled,
        minZoom,
        maxZoom,
        limitPan: limitPanRef.current,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onZoomChange: onZoomChangeRef.current,
        onPanChange: onPanChangeRef.current,
      });
    },
    [getController, isEnabled, maxZoom, minZoom, tactile],
  );

  const handlers = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture: onPointerCancel,
      onWheel,
    }),
    [onPointerCancel, onPointerDown, onPointerMove, onPointerUp, onWheel],
  );

  const activeIsPanning = isEnabled && isPanning;
  const activeIsPinching = isEnabled && isPinching;

  return useMemo(
    () => ({ isEnabled, isPanning: activeIsPanning, isPinching: activeIsPinching, handlers }),
    [activeIsPanning, activeIsPinching, handlers, isEnabled],
  );
}
