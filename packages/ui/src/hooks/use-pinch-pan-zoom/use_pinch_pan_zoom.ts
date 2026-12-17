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

  const getController = useCallback((): PinchPanZoomController => {
    controllerRef.current ??= new PinchPanZoomController();
    return controllerRef.current;
  }, []);

  useEffect(() => {
    getController().syncTransform(options.zoom, options.panX, options.panY);
    onZoomChangeRef.current = options.onZoomChange;
    onPanChangeRef.current = options.onPanChange;
    onDoubleTapRef.current = options.onDoubleTap;
  }, [
    getController,
    options.onDoubleTap,
    options.onPanChange,
    options.onZoomChange,
    options.panX,
    options.panY,
    options.zoom,
  ]);

  const panXSpring = useDragSpring({
    tier: "standard",
    onUpdate: (nextX) => {
      const controller = getController();
      controller.setPanX(nextX);
      if (controller.isReleasingInertia()) {
        onPanChangeRef.current(nextX, controller.getPanY());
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
        onPanChangeRef.current(controller.getPanX(), nextY);
      }
    },
    onSettle: () => {
      getController().setReleasingInertia(false);
    },
  });

  const onPointerDown = useCallback(
    (event: PinchPanPointerEvent): void => {
      getController().handlePointerDown(event, {
        enabled: isEnabled,
        minZoom,
        maxZoom,
        doubleTapWindowMs,
        cancelSprings: () => {
          panXSpring.cancel();
          panYSpring.cancel();
        },
        startSprings: (panX, panY) => {
          panXSpring.start(panX);
          panYSpring.start(panY);
        },
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onPanningChange: setIsPanning,
        onPinchingChange: setIsPinching,
        onZoomChange: (nextZoom) => {
          onZoomChangeRef.current(nextZoom);
        },
        onPanChange: (nextX, nextY) => {
          onPanChangeRef.current(nextX, nextY);
        },
        onDoubleTap: onDoubleTapRef.current,
      });
    },
    [
      doubleTapWindowMs,
      getController,
      isEnabled,
      maxZoom,
      minZoom,
      panXSpring,
      panYSpring,
      tactile,
    ],
  );

  const onPointerMove = useCallback(
    (event: PinchPanPointerEvent): void => {
      getController().handlePointerMove(event, {
        enabled: isEnabled,
        minZoom,
        maxZoom,
        moveSprings: (nextX, nextY, nowMs) => {
          panXSpring.move(nextX, nowMs);
          panYSpring.move(nextY, nowMs);
        },
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onZoomChange: (nextZoom) => {
          onZoomChangeRef.current(nextZoom);
        },
        onPanChange: (nextX, nextY) => {
          onPanChangeRef.current(nextX, nextY);
        },
      });
    },
    [getController, isEnabled, maxZoom, minZoom, panXSpring, panYSpring, tactile],
  );

  const releasePointer = useCallback(
    (event: PinchPanPointerEvent, allowInertia: boolean): void => {
      getController().handlePointerRelease(event, allowInertia, {
        rubberBand,
        onPinchingChange: setIsPinching,
        onPanningChange: setIsPanning,
        getVelocities: () => ({ x: panXSpring.getVelocity(), y: panYSpring.getVelocity() }),
        releaseSprings: (targetX, velocityX, targetY, velocityY) => {
          panXSpring.release(targetX, velocityX);
          panYSpring.release(targetY, velocityY);
        },
      });
    },
    [getController, panXSpring, panYSpring, rubberBand],
  );

  const onPointerUp = useCallback(
    (event: PinchPanPointerEvent): void => {
      releasePointer(event, true);
    },
    [releasePointer],
  );

  const onPointerCancel = useCallback(
    (event: PinchPanPointerEvent): void => {
      releasePointer(event, false);
    },
    [releasePointer],
  );

  const onWheel = useCallback(
    (event: PinchPanWheelEvent): void => {
      getController().handleWheel(event, {
        enabled: isEnabled,
        minZoom,
        maxZoom,
        onHaptic: (hapticEvent) => {
          tactile.trigger(hapticEvent);
        },
        onZoomChange: (nextZoom) => {
          onZoomChangeRef.current(nextZoom);
        },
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
    () => ({ isPanning: activeIsPanning, isPinching: activeIsPinching, handlers }),
    [activeIsPanning, activeIsPinching, handlers],
  );
}
