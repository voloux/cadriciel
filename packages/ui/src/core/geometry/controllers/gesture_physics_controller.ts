import type { BoundingRect } from "../types/bounding_rect.js";
import type { CartesianPoint } from "../types/cartesian_point.js";
import type { PinchScaleOptions } from "../types/pinch_scale_options.js";
import type { PinchScaleResult } from "../types/pinch_scale_result.js";
import type { SnapToGridOptions } from "../types/snap_to_grid_options.js";
import type { SnapToGridResult } from "../types/snap_to_grid_result.js";
import type { SwipeCommitResult } from "../types/swipe_commit_result.js";

export class GesturePhysicsController {
  static computeRubberBandOffset(options: {
    readonly overscrollDistance: number;
    readonly dimension: number;
    readonly resistance?: number | undefined;
  }): number {
    const resistance = options.resistance ?? 0.55;
    const dimension = Math.max(1, options.dimension);
    const absDistance = Math.abs(options.overscrollDistance);
    const sign = options.overscrollDistance < 0 ? -1 : 1;
    const damped = (absDistance * resistance * dimension) / (dimension + resistance * absDistance);
    return sign * damped;
  }

  static projectSnapVelocity(options: {
    readonly position: number;
    readonly velocity: number;
    readonly decelerationRate?: number | undefined;
  }): number {
    const rate = options.decelerationRate ?? 0.998;
    const clampedRate = Math.max(0.5, Math.min(0.9999, rate));
    const projection = (options.velocity / 1000) * (clampedRate / (1 - clampedRate));
    return options.position + projection;
  }

  static resolveAxisLock(options: {
    readonly dx: number;
    readonly dy: number;
    readonly activationDistancePx?: number | undefined;
    readonly currentLock?: "none" | "horizontal" | "vertical" | undefined;
  }): "none" | "horizontal" | "vertical" {
    if (options.currentLock !== undefined && options.currentLock !== "none") {
      return options.currentLock;
    }

    const activationDistancePx = Math.max(0, options.activationDistancePx ?? 6);
    const distance = Math.hypot(options.dx, options.dy);
    if (distance < activationDistancePx || distance === 0) {
      return "none";
    }

    if (Math.abs(options.dx) >= Math.abs(options.dy)) {
      return "horizontal";
    }
    return "vertical";
  }

  static resolveDetentIndex(options: {
    readonly detents: readonly number[];
    readonly position: number;
    readonly velocity?: number | undefined;
    readonly decelerationRate?: number | undefined;
  }): number {
    if (options.detents.length === 0) {
      return -1;
    }
    const projected = GesturePhysicsController.projectSnapVelocity({
      position: options.position,
      velocity: options.velocity ?? 0,
      decelerationRate: options.decelerationRate,
    });

    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < options.detents.length; i += 1) {
      const detent = options.detents[i];
      if (detent === undefined) {
        continue;
      }
      const distance = Math.abs(detent - projected);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i;
      }
    }
    return bestIndex;
  }

  static resolveSwipeCommit(options: {
    readonly offset: number;
    readonly velocity: number;
    readonly thresholdPx?: number | undefined;
    readonly velocityThreshold?: number | undefined;
  }): SwipeCommitResult {
    const thresholdPx = options.thresholdPx ?? 80;
    const velocityThreshold = options.velocityThreshold ?? 500;

    const absOffset = Math.abs(options.offset);
    const absVelocity = Math.abs(options.velocity);
    const sameDirection = options.offset * options.velocity >= 0;
    const isFlick = absVelocity >= velocityThreshold;

    if (isFlick && !sameDirection) {
      return { committed: false, direction: "none" };
    }

    const committedByDistance = absOffset >= thresholdPx;

    if (!committedByDistance && !isFlick) {
      return { committed: false, direction: "none" };
    }

    const metric = isFlick ? options.velocity : options.offset;
    if (metric > 0) {
      return { committed: true, direction: "positive" };
    }
    if (metric < 0) {
      return { committed: true, direction: "negative" };
    }
    return { committed: false, direction: "none" };
  }

  static computePinchScale(options: PinchScaleOptions): PinchScaleResult {
    const distance = Math.hypot(
      options.pointerB.x - options.pointerA.x,
      options.pointerB.y - options.pointerA.y,
    );
    const midpoint: CartesianPoint = {
      x: (options.pointerA.x + options.pointerB.x) / 2,
      y: (options.pointerA.y + options.pointerB.y) / 2,
    };

    const safeInitialDistance = options.initialDistance > 0 ? options.initialDistance : 1;
    const scaleRatio = distance > 0 ? distance / safeInitialDistance : 1;

    const initialScale = options.initialScale ?? 1;
    const minScale = options.minScale ?? 0.5;
    const maxScale = options.maxScale ?? 4;
    const safeInitialScale = initialScale > 0 ? initialScale : 1;

    const scale = Math.min(maxScale, Math.max(minScale, initialScale * scaleRatio));

    const initialMidpoint = options.initialMidpoint ?? midpoint;
    const initialOffset = options.initialOffset ?? { x: 0, y: 0 };

    const offsetX = midpoint.x - ((initialMidpoint.x - initialOffset.x) / safeInitialScale) * scale;
    const offsetY = midpoint.y - ((initialMidpoint.y - initialOffset.y) / safeInitialScale) * scale;

    return { distance, midpoint, scaleRatio, scale, offsetX, offsetY };
  }

  static computeEdgeAutoscroll(options: {
    readonly pointerPos: number;
    readonly containerStart: number;
    readonly containerEnd: number;
    readonly edgePx?: number | undefined;
    readonly maxSpeedPxPerFrame?: number | undefined;
  }): number {
    const edgePx = Math.max(0, options.edgePx ?? 48);
    const maxSpeedPxPerFrame = Math.max(0, options.maxSpeedPxPerFrame ?? 16);
    const containerSpan = options.containerEnd - options.containerStart;

    if (edgePx === 0 || maxSpeedPxPerFrame === 0 || containerSpan <= 0) {
      return 0;
    }

    const effectiveEdge = Math.min(edgePx, containerSpan / 2);
    const distFromStart = options.pointerPos - options.containerStart;
    if (distFromStart < effectiveEdge) {
      const ratio = Math.min(1, Math.max(0, (effectiveEdge - distFromStart) / effectiveEdge));
      return -(ratio * ratio * maxSpeedPxPerFrame);
    }

    const distFromEnd = options.containerEnd - options.pointerPos;
    if (distFromEnd < effectiveEdge) {
      const ratio = Math.min(1, Math.max(0, (effectiveEdge - distFromEnd) / effectiveEdge));
      return ratio * ratio * maxSpeedPxPerFrame;
    }

    return 0;
  }

  static isPointInSafeTriangle(
    point: CartesianPoint,
    vertexA: CartesianPoint,
    vertexB: CartesianPoint,
    vertexC: CartesianPoint,
  ): boolean {
    const d1 = GesturePhysicsController.#crossProduct(point, vertexA, vertexB);
    const d2 = GesturePhysicsController.#crossProduct(point, vertexB, vertexC);
    const d3 = GesturePhysicsController.#crossProduct(point, vertexC, vertexA);

    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;

    return !(hasNeg && hasPos);
  }

  /**
   * Projects a safe triangular hover corridor from `cursor` to the two extremal corners of
   * `targetRect` facing `cursor`, allowing diagonal travel toward a nested submenu or hover card.
   */
  static computeSafeHoverPolygon(
    cursor: CartesianPoint,
    targetRect: BoundingRect,
    padding = 4,
  ): readonly [CartesianPoint, CartesianPoint, CartesianPoint] | null {
    const left = targetRect.x - padding;
    const right = targetRect.x + targetRect.width + padding;
    const top = targetRect.y - padding;
    const bottom = targetRect.y + targetRect.height + padding;

    if (cursor.x >= left && cursor.x <= right && cursor.y >= top && cursor.y <= bottom) {
      return null;
    }

    if (cursor.x < left) {
      return [cursor, { x: left, y: top }, { x: left, y: bottom }];
    }
    if (cursor.x > right) {
      return [cursor, { x: right, y: top }, { x: right, y: bottom }];
    }
    if (cursor.y < top) {
      return [cursor, { x: left, y: top }, { x: right, y: top }];
    }
    return [cursor, { x: left, y: bottom }, { x: right, y: bottom }];
  }

  static isPointInSafeHoverCorridor(
    point: CartesianPoint,
    originCursor: CartesianPoint,
    targetRect: BoundingRect,
    padding = 4,
  ): boolean {
    const triangle = GesturePhysicsController.computeSafeHoverPolygon(
      originCursor,
      targetRect,
      padding,
    );
    if (triangle === null) {
      return true;
    }
    return GesturePhysicsController.isPointInSafeTriangle(
      point,
      triangle[0],
      triangle[1],
      triangle[2],
    );
  }

  /**
   * Returns true when pointer movement from `prevCursor` to `currCursor` reduces (or preserves)
   * Euclidean distance to `targetRect`; returns false immediately when the user reverses direction
   * toward sibling items.
   */
  static isPointerMovingTowardRect(
    prevCursor: CartesianPoint,
    currCursor: CartesianPoint,
    targetRect: BoundingRect,
  ): boolean {
    const prevDist = GesturePhysicsController.#distanceToRect(prevCursor, targetRect);
    const currDist = GesturePhysicsController.#distanceToRect(currCursor, targetRect);
    return currDist <= prevDist + 0.5;
  }

  static snapToGrid(options: SnapToGridOptions): SnapToGridResult {
    const snapPoints = options.snapPoints;
    if (snapPoints !== undefined && snapPoints.length > 0) {
      const tolerancePx = Math.max(0, options.tolerancePx ?? 8);
      let nearestPoint: number | null = null;
      let nearestDistance = Number.POSITIVE_INFINITY;

      for (const point of snapPoints) {
        const distance = Math.abs(point - options.value);
        if (distance <= tolerancePx && distance < nearestDistance) {
          nearestDistance = distance;
          nearestPoint = point;
        }
      }

      if (nearestPoint !== null) {
        return { value: nearestPoint, snapped: true, snapTarget: nearestPoint };
      }
    }

    const gridPx = options.snapToGridPx ?? 0;
    if (gridPx > 0) {
      const snappedValue = Math.round(options.value / gridPx) * gridPx;
      return { value: snappedValue, snapped: true, snapTarget: snappedValue };
    }

    return { value: options.value, snapped: false, snapTarget: null };
  }

  static resolveLogicalDirection(
    logical: "start" | "end",
    writingDirection: "ltr" | "rtl",
  ): "left" | "right" {
    if (writingDirection === "rtl") {
      return logical === "start" ? "right" : "left";
    }
    return logical === "start" ? "left" : "right";
  }

  static #crossProduct(a: CartesianPoint, b: CartesianPoint, c: CartesianPoint): number {
    return (a.x - c.x) * (b.y - c.y) - (b.x - c.x) * (a.y - c.y);
  }

  static #distanceToRect(point: CartesianPoint, rect: BoundingRect): number {
    const clampedX = Math.max(rect.x, Math.min(rect.x + rect.width, point.x));
    const clampedY = Math.max(rect.y, Math.min(rect.y + rect.height, point.y));
    return Math.hypot(point.x - clampedX, point.y - clampedY);
  }

  computeRubberBandOffset(options: {
    readonly overscrollDistance: number;
    readonly dimension: number;
    readonly resistance?: number | undefined;
  }): number {
    return GesturePhysicsController.computeRubberBandOffset(options);
  }

  projectSnapVelocity(options: {
    readonly position: number;
    readonly velocity: number;
    readonly decelerationRate?: number | undefined;
  }): number {
    return GesturePhysicsController.projectSnapVelocity(options);
  }

  resolveAxisLock(options: {
    readonly dx: number;
    readonly dy: number;
    readonly activationDistancePx?: number | undefined;
    readonly currentLock?: "none" | "horizontal" | "vertical" | undefined;
  }): "none" | "horizontal" | "vertical" {
    return GesturePhysicsController.resolveAxisLock(options);
  }

  resolveDetentIndex(options: {
    readonly detents: readonly number[];
    readonly position: number;
    readonly velocity?: number | undefined;
    readonly decelerationRate?: number | undefined;
  }): number {
    return GesturePhysicsController.resolveDetentIndex(options);
  }

  resolveSwipeCommit(options: {
    readonly offset: number;
    readonly velocity: number;
    readonly thresholdPx?: number | undefined;
    readonly velocityThreshold?: number | undefined;
  }): SwipeCommitResult {
    return GesturePhysicsController.resolveSwipeCommit(options);
  }

  computePinchScale(options: PinchScaleOptions): PinchScaleResult {
    return GesturePhysicsController.computePinchScale(options);
  }

  computeEdgeAutoscroll(options: {
    readonly pointerPos: number;
    readonly containerStart: number;
    readonly containerEnd: number;
    readonly edgePx?: number | undefined;
    readonly maxSpeedPxPerFrame?: number | undefined;
  }): number {
    return GesturePhysicsController.computeEdgeAutoscroll(options);
  }

  isPointInSafeTriangle(
    point: CartesianPoint,
    vertexA: CartesianPoint,
    vertexB: CartesianPoint,
    vertexC: CartesianPoint,
  ): boolean {
    return GesturePhysicsController.isPointInSafeTriangle(point, vertexA, vertexB, vertexC);
  }

  snapToGrid(options: SnapToGridOptions): SnapToGridResult {
    return GesturePhysicsController.snapToGrid(options);
  }

  resolveLogicalDirection(
    logical: "start" | "end",
    writingDirection: "ltr" | "rtl",
  ): "left" | "right" {
    return GesturePhysicsController.resolveLogicalDirection(logical, writingDirection);
  }
}
