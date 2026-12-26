import { GesturePhysicsController, NodeBoundsReader } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { PanLimitConfig } from "../types/pan_limit_config.js";
import type { PanSession } from "../types/pan_session.js";
import type { PinchPanPointerEvent } from "../types/pinch_pan_pointer_event.js";
import type { PinchPanTapConfig } from "../types/pinch_pan_tap_config.js";
import type { PinchPanWheelEvent } from "../types/pinch_pan_wheel_event.js";
import type { PinchSession } from "../types/pinch_session.js";
import type { PointerPoint } from "../types/pointer_point.js";
import type { TapRecord } from "../types/tap_record.js";

/**
 * Zooms and moves content with fingers, the mouse, and the wheel. The content is drawn with
 * `translate(panX, panY) scale(zoom)` around the middle of the element that has the handlers, and
 * that element stays in its place.
 */
export class PinchPanZoomController {
  static readonly DEFAULT_MIN_ZOOM = 0.5;
  static readonly DEFAULT_MAX_ZOOM = 4;
  static readonly DOUBLE_TAP_MAX_DISTANCE_PX = 24;
  static readonly INERTIA_PROJECTION_SECONDS = 0.12;
  static readonly WHEEL_ZOOM_SENSITIVITY = 0.002;
  /**
   * Browsers report the pinch of a trackpad as a wheel event with the Ctrl key, in hundredths of
   * the exponent of its scale. A wheel that is turned with Ctrl sends larger steps.
   */
  static readonly TRACKPAD_PINCH_SENSITIVITY = 0.01;
  static readonly TRACKPAD_PINCH_MAX_DELTA = 50;
  /** Movement in px up to which a press is a tap. */
  static readonly TAP_SLOP_PX = 6;

  readonly #pointers = new Map<number, PointerPoint>();
  #panSession: PanSession | null = null;
  #pinchSession: PinchSession | null = null;
  /** The press that is under way, as long as it can become a tap. */
  #press: TapRecord | null = null;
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

  /** The middle of an element, or `null` where its place is not known. */
  static #readCenter(node: unknown): PointerPoint | null {
    const bounds = NodeBoundsReader.read(node);
    return bounds === null || bounds.width <= 0 || bounds.height <= 0
      ? null
      : { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
  }

  /** A place in the window, measured from the middle of an element. */
  static #resolveAnchor(point: PointerPoint, node: unknown): PointerPoint | undefined {
    const center = PinchPanZoomController.#readCenter(node);
    return center === null ? undefined : { x: point.x - center.x, y: point.y - center.y };
  }

  /** Moves the content so that the part of it that was at `from` is at `to` at another zoom. */
  static #anchorPan(options: {
    readonly from: PointerPoint;
    readonly to: PointerPoint;
    readonly pan: PointerPoint;
    readonly zoomRatio: number;
  }): PointerPoint {
    const { from, to, pan, zoomRatio } = options;
    return { x: to.x - (from.x - pan.x) * zoomRatio, y: to.y - (from.y - pan.y) * zoomRatio };
  }

  syncTransform(zoom: number, panX: number, panY: number): void {
    this.#zoom = zoom;
    this.#panX = panX;
    this.#panY = panY;
  }

  getZoom(): number {
    return this.#zoom;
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

  /** Reports a zoom within the limits, and returns it. */
  emitZoomWithBoundary(
    rawZoom: number,
    config: {
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly snapZoom?: ((zoom: number) => number) | undefined;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onZoomChange: (nextZoom: number) => void;
    },
  ): number {
    const clamped = Math.min(config.maxZoom, Math.max(config.minZoom, rawZoom));
    const isBoundary = clamped <= config.minZoom || clamped >= config.maxZoom;

    if (isBoundary && !this.#atZoomBoundary) {
      this.#atZoomBoundary = true;
      config.onHaptic("boundary");
    } else if (!isBoundary) {
      this.#atZoomBoundary = false;
    }

    this.#zoom = config.snapZoom?.(clamped) ?? clamped;
    config.onZoomChange(this.#zoom);
    return this.#zoom;
  }

  #movePan(pan: PointerPoint, config: PanLimitConfig): void {
    const { x, y } = config.limitPan?.(pan, this.#zoom) ?? pan;
    this.#panX = x;
    this.#panY = y;
    config.onPanChange(x, y, this.#zoom);
  }

  #startPan(
    pointerId: number,
    point: PointerPoint,
    startSprings: (panX: number, panY: number) => void,
  ): void {
    this.#panSession = {
      pointerId,
      startX: point.x,
      startY: point.y,
      initialPanX: this.#panX,
      initialPanY: this.#panY,
    };
    startSprings(this.#panX, this.#panY);
  }

  #startPinch(node: unknown): void {
    const [first, second] = this.#pointers.values();
    if (first === undefined || second === undefined) {
      return;
    }
    const pan = { x: this.#panX, y: this.#panY };
    const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    // Content whose place is not known grows around its own middle, wherever the fingers are.
    const origin = PinchPanZoomController.#readCenter(node) ?? {
      x: midpoint.x - pan.x,
      y: midpoint.y - pan.y,
    };
    const distance = Math.hypot(second.x - first.x, second.y - first.y);
    this.#panSession = null;
    this.#pinchSession = {
      origin,
      initialDistance: distance > 0 ? distance : 1,
      initialScale: this.#zoom,
      initialMidpoint: { x: midpoint.x - origin.x, y: midpoint.y - origin.y },
      initialOffset: pan,
    };
  }

  handlePointerDown(
    event: PinchPanPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly cancelSprings: () => void;
      readonly startSprings: (panX: number, panY: number) => void;
      readonly onPanningChange: (panning: boolean) => void;
      readonly onPinchingChange: (pinching: boolean) => void;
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
      const timeMs = PinchPanZoomController.#getEventTimeMs(event.timeStamp);
      this.#press = { timeMs, x: point.x, y: point.y };
      this.#startPan(event.pointerId ?? 0, point, config.startSprings);
      config.onPanningChange(true);
      return;
    }

    this.#press = null;
    this.#lastTap = null;
    if (this.#pointers.size === 2) {
      this.#startPinch(event.currentTarget);
      config.onPanningChange(false);
      config.onPinchingChange(true);
    }
  }

  handlePointerMove(
    event: PinchPanPointerEvent,
    config: PanLimitConfig & {
      readonly enabled: boolean;
      readonly minZoom: number;
      readonly maxZoom: number;
      readonly snapZoom?: ((zoom: number) => number) | undefined;
      readonly moveSprings: (nextX: number, nextY: number, nowMs: number) => void;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onZoomChange: (nextZoom: number) => void;
    },
  ): void {
    if (!config.enabled || !this.#pointers.has(event.pointerId ?? 0)) {
      return;
    }

    this.#pointers.set(event.pointerId ?? 0, { x: event.clientX, y: event.clientY });
    const press = this.#press;
    if (
      press !== null &&
      Math.hypot(event.clientX - press.x, event.clientY - press.y) >
        PinchPanZoomController.TAP_SLOP_PX
    ) {
      this.#press = null;
      this.#lastTap = null;
    }

    const pinchSession = this.#pinchSession;
    if (this.#pointers.size >= 2 && pinchSession !== null) {
      const [pointerA, pointerB] = this.#pointers.values();
      if (pointerA === undefined || pointerB === undefined) {
        return;
      }

      const { origin, initialMidpoint, initialOffset, initialScale } = pinchSession;
      const { scale, midpoint } = GesturePhysicsController.computePinchScale({
        pointerA,
        pointerB,
        initialDistance: pinchSession.initialDistance,
        initialScale,
        minScale: config.minZoom,
        maxScale: config.maxZoom,
      });
      const zoom = this.emitZoomWithBoundary(scale, config);
      this.#movePan(
        PinchPanZoomController.#anchorPan({
          from: initialMidpoint,
          to: { x: midpoint.x - origin.x, y: midpoint.y - origin.y },
          pan: initialOffset,
          zoomRatio: initialScale > 0 ? zoom / initialScale : 1,
        }),
        config,
      );
      return;
    }

    const panSession = this.#panSession;
    if (this.#pointers.size === 1 && panSession?.pointerId === (event.pointerId ?? 0)) {
      this.#movePan(
        {
          x: panSession.initialPanX + (event.clientX - panSession.startX),
          y: panSession.initialPanY + (event.clientY - panSession.startY),
        },
        config,
      );
      config.moveSprings(
        this.#panX,
        this.#panY,
        PinchPanZoomController.#getEventTimeMs(event.timeStamp),
      );
    }
  }

  /** Zooms to 200%, or back to 100%, unless the app decides what a double tap does. */
  #handleDoubleTap(point: PointerPoint, node: unknown, config: PinchPanTapConfig): void {
    config.onHaptic("snap");
    if (config.onDoubleTap !== undefined) {
      config.onDoubleTap(point.x, point.y, PinchPanZoomController.#resolveAnchor(point, node));
      return;
    }

    const previousZoom = this.#zoom;
    if (previousZoom > 1.01) {
      this.#zoom = Math.min(config.maxZoom, Math.max(config.minZoom, 1));
      config.onZoomChange(this.#zoom);
      this.#movePan({ x: 0, y: 0 }, config);
      return;
    }
    this.#zoom = Math.min(config.maxZoom, 2);
    config.onZoomChange(this.#zoom);
    this.#zoomInto(point, node, previousZoom, config);
  }

  /** Keeps the content at a place in the window where it is after a change of the zoom. */
  #zoomInto(
    point: PointerPoint,
    node: unknown,
    previousZoom: number,
    config: PanLimitConfig,
  ): void {
    const anchor = PinchPanZoomController.#resolveAnchor(point, node);
    if (anchor !== undefined && previousZoom > 0 && previousZoom !== this.#zoom) {
      this.#movePan(
        PinchPanZoomController.#anchorPan({
          from: anchor,
          to: anchor,
          pan: { x: this.#panX, y: this.#panY },
          zoomRatio: this.#zoom / previousZoom,
        }),
        config,
      );
    }
  }

  #handleTap(press: TapRecord, event: PinchPanPointerEvent, config: PinchPanTapConfig): void {
    const lastTap = this.#lastTap;
    this.#lastTap = null;
    const nowMs = PinchPanZoomController.#getEventTimeMs(event.timeStamp);
    if (nowMs - press.timeMs > config.doubleTapWindowMs) {
      return;
    }
    if (
      lastTap !== null &&
      press.timeMs - lastTap.timeMs <= config.doubleTapWindowMs &&
      Math.hypot(press.x - lastTap.x, press.y - lastTap.y) <=
        PinchPanZoomController.DOUBLE_TAP_MAX_DISTANCE_PX
    ) {
      this.#handleDoubleTap(press, event.currentTarget, config);
    } else {
      this.#lastTap = press;
    }
  }

  handlePointerRelease(
    event: PinchPanPointerEvent,
    isCanceled: boolean,
    config: PinchPanTapConfig & {
      readonly rubberBand: boolean;
      readonly startSprings: (panX: number, panY: number) => void;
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

    if (this.#pointers.size >= 2) {
      this.#startPinch(event.currentTarget);
      return;
    }

    const wasPinching = this.#pinchSession !== null;
    this.#pinchSession = null;
    config.onPinchingChange(false);

    // The finger that is left after a pinch goes on moving the content.
    const [last] = this.#pointers;
    if (last !== undefined) {
      if (wasPinching) {
        this.#startPan(last[0], last[1], config.startSprings);
        config.onPanningChange(true);
      }
      return;
    }

    const press = this.#press;
    const wasPanning = this.#panSession !== null;
    this.#press = null;
    this.#panSession = null;
    config.onPanningChange(false);
    if (isCanceled) {
      this.#lastTap = null;
      return;
    }
    if (press !== null) {
      this.#handleTap(press, event, config);
      return;
    }

    DomInteractionController.ignoreClickAfterDrag();
    if (wasPanning && config.rubberBand) {
      const { x: velocityX, y: velocityY } = config.getVelocities();
      if (Math.abs(velocityX) > 20 || Math.abs(velocityY) > 20) {
        const target = {
          x: this.#panX + velocityX * PinchPanZoomController.INERTIA_PROJECTION_SECONDS,
          y: this.#panY + velocityY * PinchPanZoomController.INERTIA_PROJECTION_SECONDS,
        };
        const { x, y } = config.limitPan?.(target, this.#zoom) ?? target;
        this.#releasingInertia = true;
        config.releaseSprings(x, velocityX, y, velocityY);
      }
    }
  }

  handleWheel(
    event: PinchPanWheelEvent,
    config: PanLimitConfig & {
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
    const maxDelta = PinchPanZoomController.TRACKPAD_PINCH_MAX_DELTA;
    const exponent =
      event.ctrlKey === true
        ? Math.max(-maxDelta, Math.min(maxDelta, event.deltaY)) *
          PinchPanZoomController.TRACKPAD_PINCH_SENSITIVITY
        : event.deltaY * PinchPanZoomController.WHEEL_ZOOM_SENSITIVITY;
    const previousZoom = this.#zoom;
    this.emitZoomWithBoundary(previousZoom * Math.exp(-exponent), config);
    if (event.clientX !== undefined && event.clientY !== undefined) {
      const point = { x: event.clientX, y: event.clientY };
      this.#zoomInto(point, event.currentTarget, previousZoom, config);
    }
  }
}
