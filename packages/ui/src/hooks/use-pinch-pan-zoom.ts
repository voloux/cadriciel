import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { computePinchScale } from "@voloux/ui/core";
import { useDragSpring } from "@voloux/ui/motion";
import { useVolouxConfig } from "@voloux/ui/surface";

import { safeReleasePointerCapture } from "../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../utils/safe-set-pointer-capture.js";
import { useTactileFeedback } from "./use-tactile-feedback.js";

interface PinchPanPointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly clientY: number;
  readonly timeStamp?: number | undefined;
  readonly currentTarget?: unknown;
}

interface PinchPanWheelEvent {
  readonly deltaY: number;
  readonly preventDefault?: (() => void) | undefined;
}

interface PinchPanZoomOptions {
  readonly zoom: number;
  readonly minZoom?: number | undefined;
  readonly maxZoom?: number | undefined;
  readonly panX: number;
  readonly panY: number;
  readonly enabled?: boolean | undefined;
  readonly onZoomChange: (nextZoom: number) => void;
  readonly onPanChange: (nextX: number, nextY: number) => void;
  readonly onDoubleTap?: ((clientX: number, clientY: number) => void) | undefined;
}

interface PointerPoint {
  readonly x: number;
  readonly y: number;
}

interface PanSession {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly initialPanX: number;
  readonly initialPanY: number;
}

interface PinchSession {
  readonly initialDistance: number;
  readonly initialScale: number;
  readonly initialMidpoint: PointerPoint;
  readonly initialOffset: PointerPoint;
}

interface TapRecord {
  readonly timeMs: number;
  readonly x: number;
  readonly y: number;
}

const DEFAULT_MIN_ZOOM = 0.5;
const DEFAULT_MAX_ZOOM = 4;
const DOUBLE_TAP_MAX_DISTANCE_PX = 24;
const INERTIA_PROJECTION_SECONDS = 0.12;
const WHEEL_ZOOM_SENSITIVITY = 0.002;

function getEventTimeMs(timeStamp: number | undefined): number {
  if (timeStamp !== undefined && Number.isFinite(timeStamp) && timeStamp > 0) {
    return timeStamp;
  }
  return Date.now();
}

export function usePinchPanZoom(options: PinchPanZoomOptions): {
  readonly isPanning: boolean;
  readonly isPinching: boolean;
  readonly handlers: {
    readonly onPointerDown: (event: PinchPanPointerEvent) => void;
    readonly onPointerMove: (event: PinchPanPointerEvent) => void;
    readonly onPointerUp: (event: PinchPanPointerEvent) => void;
    readonly onPointerCancel: (event: PinchPanPointerEvent) => void;
    readonly onLostPointerCapture: (event: PinchPanPointerEvent) => void;
    readonly onWheel: (event: PinchPanWheelEvent) => void;
  };
} {
  const config = useVolouxConfig();
  const tactile = useTactileFeedback();

  const gesturesConfig = config.interaction.gestures;
  const isEnabled = gesturesConfig.enabled && gesturesConfig.pinchZoom && (options.enabled ?? true);
  const minZoom = options.minZoom ?? DEFAULT_MIN_ZOOM;
  const maxZoom = Math.max(minZoom, options.maxZoom ?? DEFAULT_MAX_ZOOM);
  const doubleTapWindowMs = Math.max(0, gesturesConfig.doubleTapWindowMs);
  const rubberBand = gesturesConfig.rubberBand;

  const [isPanning, setIsPanning] = useState(false);
  const [isPinching, setIsPinching] = useState(false);

  const pointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const panSessionRef = useRef<PanSession | null>(null);
  const pinchSessionRef = useRef<PinchSession | null>(null);
  const lastTapRef = useRef<TapRecord | null>(null);
  const atZoomBoundaryRef = useRef(false);
  const releasingInertiaRef = useRef(false);

  const zoomRef = useRef(options.zoom);
  const panXRef = useRef(options.panX);
  const panYRef = useRef(options.panY);
  const onZoomChangeRef = useRef(options.onZoomChange);
  const onPanChangeRef = useRef(options.onPanChange);
  const onDoubleTapRef = useRef(options.onDoubleTap);

  useEffect(() => {
    zoomRef.current = options.zoom;
    panXRef.current = options.panX;
    panYRef.current = options.panY;
    onZoomChangeRef.current = options.onZoomChange;
    onPanChangeRef.current = options.onPanChange;
    onDoubleTapRef.current = options.onDoubleTap;
  }, [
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
      panXRef.current = nextX;
      if (releasingInertiaRef.current) {
        onPanChangeRef.current(nextX, panYRef.current);
      }
    },
    onSettle: () => {
      releasingInertiaRef.current = false;
    },
  });

  const panYSpring = useDragSpring({
    tier: "standard",
    onUpdate: (nextY) => {
      panYRef.current = nextY;
      if (releasingInertiaRef.current) {
        onPanChangeRef.current(panXRef.current, nextY);
      }
    },
    onSettle: () => {
      releasingInertiaRef.current = false;
    },
  });

  const emitZoomWithBoundary = useCallback(
    (rawZoom: number): void => {
      const clamped = Math.min(maxZoom, Math.max(minZoom, rawZoom));
      const isBoundary = clamped <= minZoom || clamped >= maxZoom;

      if (isBoundary && !atZoomBoundaryRef.current) {
        atZoomBoundaryRef.current = true;
        tactile.trigger("boundary");
      } else if (!isBoundary) {
        atZoomBoundaryRef.current = false;
      }

      zoomRef.current = clamped;
      onZoomChangeRef.current(clamped);
    },
    [maxZoom, minZoom, tactile],
  );

  const onPointerDown = useCallback(
    (event: PinchPanPointerEvent): void => {
      if (!isEnabled) {
        return;
      }

      releasingInertiaRef.current = false;
      panXSpring.cancel();
      panYSpring.cancel();

      const point: PointerPoint = { x: event.clientX, y: event.clientY };
      pointersRef.current.set(event.pointerId ?? 0, point);
      safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);

      if (pointersRef.current.size === 1) {
        const nowMs = getEventTimeMs(event.timeStamp);
        const prevTap = lastTapRef.current;

        if (
          prevTap !== null &&
          nowMs - prevTap.timeMs <= doubleTapWindowMs &&
          Math.hypot(point.x - prevTap.x, point.y - prevTap.y) <= DOUBLE_TAP_MAX_DISTANCE_PX
        ) {
          lastTapRef.current = null;
          tactile.trigger("snap");

          if (onDoubleTapRef.current !== undefined) {
            onDoubleTapRef.current(point.x, point.y);
          } else {
            const shouldReset = zoomRef.current > 1.01;
            const nextZoom = shouldReset
              ? Math.min(maxZoom, Math.max(minZoom, 1))
              : Math.min(maxZoom, 2);
            zoomRef.current = nextZoom;
            onZoomChangeRef.current(nextZoom);
            if (shouldReset) {
              panXRef.current = 0;
              panYRef.current = 0;
              onPanChangeRef.current(0, 0);
            }
          }
          return;
        }

        lastTapRef.current = { timeMs: nowMs, x: point.x, y: point.y };
        panSessionRef.current = {
          pointerId: event.pointerId ?? 0,
          startX: point.x,
          startY: point.y,
          initialPanX: panXRef.current,
          initialPanY: panYRef.current,
        };
        panXSpring.start(panXRef.current);
        panYSpring.start(panYRef.current);
        setIsPanning(true);
        return;
      }

      if (pointersRef.current.size === 2) {
        const points = [...pointersRef.current.values()];
        const first = points[0];
        const second = points[1];
        if (first !== undefined && second !== undefined) {
          const initialDistance = Math.hypot(second.x - first.x, second.y - first.y);
          pinchSessionRef.current = {
            initialDistance: initialDistance > 0 ? initialDistance : 1,
            initialScale: zoomRef.current,
            initialMidpoint: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
            initialOffset: { x: panXRef.current, y: panYRef.current },
          };
          panSessionRef.current = null;
          setIsPanning(false);
          setIsPinching(true);
        }
      }
    },
    [doubleTapWindowMs, isEnabled, maxZoom, minZoom, panXSpring, panYSpring, tactile],
  );

  const onPointerMove = useCallback(
    (event: PinchPanPointerEvent): void => {
      if (!isEnabled || !pointersRef.current.has(event.pointerId ?? 0)) {
        return;
      }

      pointersRef.current.set(event.pointerId ?? 0, { x: event.clientX, y: event.clientY });

      if (pointersRef.current.size >= 2 && pinchSessionRef.current !== null) {
        const points = [...pointersRef.current.values()];
        const pointerA = points[0];
        const pointerB = points[1];
        if (pointerA === undefined || pointerB === undefined) {
          return;
        }

        const result = computePinchScale({
          pointerA,
          pointerB,
          initialDistance: pinchSessionRef.current.initialDistance,
          initialScale: pinchSessionRef.current.initialScale,
          minScale: minZoom,
          maxScale: maxZoom,
          initialMidpoint: pinchSessionRef.current.initialMidpoint,
          initialOffset: pinchSessionRef.current.initialOffset,
        });

        emitZoomWithBoundary(result.scale);
        panXRef.current = result.offsetX;
        panYRef.current = result.offsetY;
        onPanChangeRef.current(result.offsetX, result.offsetY);
        return;
      }

      const panSession = panSessionRef.current;
      if (pointersRef.current.size === 1 && panSession?.pointerId === (event.pointerId ?? 0)) {
        const nextX = panSession.initialPanX + (event.clientX - panSession.startX);
        const nextY = panSession.initialPanY + (event.clientY - panSession.startY);
        const nowMs = getEventTimeMs(event.timeStamp);

        panXSpring.move(nextX, nowMs);
        panYSpring.move(nextY, nowMs);
        panXRef.current = nextX;
        panYRef.current = nextY;
        onPanChangeRef.current(nextX, nextY);
      }
    },
    [emitZoomWithBoundary, isEnabled, maxZoom, minZoom, panXSpring, panYSpring],
  );

  const releasePointer = useCallback(
    (event: PinchPanPointerEvent, allowInertia: boolean): void => {
      if (!pointersRef.current.has(event.pointerId ?? 0)) {
        return;
      }

      pointersRef.current.delete(event.pointerId ?? 0);
      safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);

      if (pointersRef.current.size < 2) {
        pinchSessionRef.current = null;
        setIsPinching(false);
      }

      if (pointersRef.current.size === 0) {
        const wasPanning = panSessionRef.current !== null;
        panSessionRef.current = null;
        setIsPanning(false);

        if (wasPanning && allowInertia && rubberBand) {
          const velocityX = panXSpring.getVelocity();
          const velocityY = panYSpring.getVelocity();
          if (Math.abs(velocityX) > 20 || Math.abs(velocityY) > 20) {
            releasingInertiaRef.current = true;
            panXSpring.release(panXRef.current + velocityX * INERTIA_PROJECTION_SECONDS, velocityX);
            panYSpring.release(panYRef.current + velocityY * INERTIA_PROJECTION_SECONDS, velocityY);
          }
        }
      }
    },
    [panXSpring, panYSpring, rubberBand],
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
      if (!isEnabled) {
        return;
      }

      event.preventDefault?.();
      const factor = Math.exp(-event.deltaY * WHEEL_ZOOM_SENSITIVITY);
      emitZoomWithBoundary(zoomRef.current * factor);
    },
    [emitZoomWithBoundary, isEnabled],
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
