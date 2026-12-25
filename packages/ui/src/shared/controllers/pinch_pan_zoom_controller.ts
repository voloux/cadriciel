import { GesturePhysicsController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { PanSession } from "../types/pan_session.js";
import type { PinchPanPointerEvent } from "../types/pinch_pan_pointer_event.js";
import type { PinchPanWheelEvent } from "../types/pinch_pan_wheel_event.js";
import type { PinchSession } from "../types/pinch_session.js";
import type { PointerPoint } from "../types/pointer_point.js";
import type { TapRecord } from "../types/tap_record.js";

export class PinchPanZoomController {
  static readonly DEFAULT_MIN_ZOOM = 0.5;
  static readonly DEFAULT_MAX_ZOOM = 4;
  static readonly DOUBLE_TAP_MAX_DISTANCE_PX = 24;
  static readonly INERTIA_PROJECTION_SECONDS = 0.12;
  static readonly WHEEL_ZOOM_SENSITIVITY = 0.002;

  readonly #pointers = new Map<number, PointerPoint>();
  #panSession: PanSession | null = null;
  #pinchSession: PinchSession | null = null;
  #lastTap: TapRecord | null = null;
  #atZoomBoundary = false;
  #releasingInertia = false;
  #zoom: number;
  #panX: number;
  #panY: number;

  constructor(initialZoom = 1, initialPanX = 0, initialPanY = 0) {
    this.#zoom = initialZoom;
    this.#panX = initialPanX;
    this.#panY = initialPanY;
  }

  static #getEventTimeMs(timeStamp: number | undefined): number {
    if (timeStamp !== undefined && Number.isFinite(timeStamp) && timeStamp > 0) {
      return timeStamp;
    }
    return Date.now();
  }

  syncTransform(zoom: number, panX: number, panY: number): void {
    this.#zoom = zoom;
    this.#panX = panX;
    this.#panY = panY;
  }

  getPanX(): number {
    return this.#panX;
  }

  getPanY(): number {
    return this.#panY;
  }

  setPanX(nextX: number): void {
    this.#panX = nextX;
  }

  setPanY(nextY: number): void {
    this.#panY = nextY;
  }

  isReleasingInertia(): boolean {
    return this.#releasingInertia;
  }

  setReleasingInertia(active: boolean): void {
    this.#releasingInertia = active;
  }

  emitZoomWithBoundary(
    rawZoom: number,
    config: {
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onZoomChange: (nextZoom: number) => void;
    },
  ): void {
    const clamped = Math.min(config.maxZoom, Math.max(config.minZoom, rawZoom));
    const isBoundary = clamped <= config.minZoom || clamped >= config.maxZoom;

    if (isBoundary && !this.#atZoomBoundary) {
      this.#atZoomBoundary = true;
      config.onHaptic("boundary");
    } else if (!isBoundary) {
      this.#atZoomBoundary = false;
    }

    this.#zoom = clamped;
    config.onZoomChange(clamped);
  }

  handlePointerDown(
    event: PinchPanPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly doubleTapWindowMs: number;
      readonly cancelSprings: () => void;
      readonly startSprings: (panX: number, panY: number) => void;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onPanningChange: (panning: boolean) => void;
      readonly onPinchingChange: (pinching: boolean) => void;
      readonly onZoomChange: (nextZoom: number) => void;
      readonly onPanChange: (nextX: number, nextY: number) => void;
      readonly onDoubleTap?: ((clientX: number, clientY: number) => void) | undefined;
    },
  ): void {
    if (!config.enabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }

    this.#releasingInertia = false;
    config.cancelSprings();

    const point: PointerPoint = { x: event.clientX, y: event.clientY };
    this.#pointers.set(event.pointerId ?? 0, point);
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);

    if (this.#pointers.size === 1) {
      const nowMs = PinchPanZoomController.#getEventTimeMs(event.timeStamp);
      const prevTap = this.#lastTap;

      if (
        prevTap !== null &&
        nowMs - prevTap.timeMs <= config.doubleTapWindowMs &&
        Math.hypot(point.x - prevTap.x, point.y - prevTap.y) <=
          PinchPanZoomController.DOUBLE_TAP_MAX_DISTANCE_PX
      ) {
        this.#lastTap = null;
        config.onHaptic("snap");

        if (config.onDoubleTap !== undefined) {
          config.onDoubleTap(point.x, point.y);
        } else {
          const shouldReset = this.#zoom > 1.01;
          const nextZoom = shouldReset
            ? Math.min(config.maxZoom, Math.max(config.minZoom, 1))
            : Math.min(config.maxZoom, 2);
          this.#zoom = nextZoom;
          config.onZoomChange(nextZoom);
          if (shouldReset) {
            this.#panX = 0;
            this.#panY = 0;
            config.onPanChange(0, 0);
          }
        }
        return;
      }

      this.#lastTap = { timeMs: nowMs, x: point.x, y: point.y };
      this.#panSession = {
        pointerId: event.pointerId ?? 0,
        startX: point.x,
        startY: point.y,
        initialPanX: this.#panX,
        initialPanY: this.#panY,
      };
      config.startSprings(this.#panX, this.#panY);
      config.onPanningChange(true);
      return;
    }

    if (this.#pointers.size === 2) {
      const points = [...this.#pointers.values()];
      const first = points[0];
      const second = points[1];
      if (first !== undefined && second !== undefined) {
        const initialDistance = Math.hypot(second.x - first.x, second.y - first.y);
        this.#pinchSession = {
          initialDistance: initialDistance > 0 ? initialDistance : 1,
          initialScale: this.#zoom,
          initialMidpoint: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
          initialOffset: { x: this.#panX, y: this.#panY },
        };
        this.#panSession = null;
        config.onPanningChange(false);
        config.onPinchingChange(true);
      }
    }
  }

  handlePointerMove(
    event: PinchPanPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly moveSprings: (nextX: number, nextY: number, nowMs: number) => void;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onZoomChange: (nextZoom: number) => void;
      readonly onPanChange: (nextX: number, nextY: number) => void;
    },
  ): void {
    if (!config.enabled || !this.#pointers.has(event.pointerId ?? 0)) {
      return;
    }

    this.#pointers.set(event.pointerId ?? 0, { x: event.clientX, y: event.clientY });

    if (this.#pointers.size >= 2 && this.#pinchSession !== null) {
      const points = [...this.#pointers.values()];
      const pointerA = points[0];
      const pointerB = points[1];
      if (pointerA === undefined || pointerB === undefined) {
        return;
      }

      const result = GesturePhysicsController.computePinchScale({
        pointerA,
        pointerB,
        initialDistance: this.#pinchSession.initialDistance,
        initialScale: this.#pinchSession.initialScale,
        minScale: config.minZoom,
        maxScale: config.maxZoom,
        initialMidpoint: this.#pinchSession.initialMidpoint,
        initialOffset: this.#pinchSession.initialOffset,
      });

      this.emitZoomWithBoundary(result.scale, {
        minZoom: config.minZoom,
        maxZoom: config.maxZoom,
        onHaptic: config.onHaptic,
        onZoomChange: config.onZoomChange,
      });
      this.#panX = result.offsetX;
      this.#panY = result.offsetY;
      config.onPanChange(result.offsetX, result.offsetY);
      return;
    }

    const panSession = this.#panSession;
    if (this.#pointers.size === 1 && panSession?.pointerId === (event.pointerId ?? 0)) {
      const nextX = panSession.initialPanX + (event.clientX - panSession.startX);
      const nextY = panSession.initialPanY + (event.clientY - panSession.startY);
      const nowMs = PinchPanZoomController.#getEventTimeMs(event.timeStamp);

      config.moveSprings(nextX, nextY, nowMs);
      this.#panX = nextX;
      this.#panY = nextY;
      config.onPanChange(nextX, nextY);
    }
  }

  handlePointerRelease(
    event: PinchPanPointerEvent,
    allowInertia: boolean,
    config: {
      readonly rubberBand: boolean;
      readonly onPinchingChange: (pinching: boolean) => void;
      readonly onPanningChange: (panning: boolean) => void;
      readonly getVelocities: () => { readonly x: number; readonly y: number };
      readonly releaseSprings: (
        targetX: number,
        velocityX: number,
        targetY: number,
        velocityY: number,
      ) => void;
    },
  ): void {
    if (!this.#pointers.has(event.pointerId ?? 0)) {
      return;
    }

    this.#pointers.delete(event.pointerId ?? 0);
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);

    if (this.#pointers.size < 2) {
      this.#pinchSession = null;
      config.onPinchingChange(false);
    }

    if (this.#pointers.size === 0) {
      const wasPanning = this.#panSession !== null;
      this.#panSession = null;
      config.onPanningChange(false);

      if (wasPanning && allowInertia && config.rubberBand) {
        const { x: velocityX, y: velocityY } = config.getVelocities();
        if (Math.abs(velocityX) > 20 || Math.abs(velocityY) > 20) {
          this.#releasingInertia = true;
          config.releaseSprings(
            this.#panX + velocityX * PinchPanZoomController.INERTIA_PROJECTION_SECONDS,
            velocityX,
            this.#panY + velocityY * PinchPanZoomController.INERTIA_PROJECTION_SECONDS,
            velocityY,
          );
        }
      }
    }
  }

  handleWheel(
    event: PinchPanWheelEvent,
    config: {
      readonly enabled: boolean;
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onZoomChange: (nextZoom: number) => void;
    },
  ): void {
    if (!config.enabled) {
      return;
    }

    event.preventDefault?.();
    const factor = Math.exp(-event.deltaY * PinchPanZoomController.WHEEL_ZOOM_SENSITIVITY);
    this.emitZoomWithBoundary(this.#zoom * factor, {
      minZoom: config.minZoom,
      maxZoom: config.maxZoom,
      onHaptic: config.onHaptic,
      onZoomChange: config.onZoomChange,
    });
  }
}
