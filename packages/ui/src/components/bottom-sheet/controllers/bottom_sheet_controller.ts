import { BaseController, GesturePhysicsController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { defaultBottomSheetDetents } from "../constants/default_bottom_sheet_detents.js";
import { BottomSheetModel } from "../models/bottom_sheet_model.js";

import type { OpenChangeReason } from "@voloux/ui/core";

import type { BottomSheetDragCallbacks } from "../types/bottom_sheet_drag_callbacks.js";
import type { BottomSheetDragStart } from "../types/bottom_sheet_drag_start.js";
import type { BottomSheetKeyEvent } from "../types/bottom_sheet_key_event.js";
import type { BottomSheetPointerEvent } from "../types/bottom_sheet_pointer_event.js";
import type { BottomSheetState } from "../types/bottom_sheet_state.js";
import type { BottomSheetSyncOptions } from "../types/bottom_sheet_sync_options.js";

export class BottomSheetController extends BaseController<BottomSheetState, BottomSheetModel> {
  static readonly DRAG_ACTIVATION_PX = 4;

  #detents: readonly number[] = defaultBottomSheetDetents;
  #viewportHeight = 800;
  #closeOnBackdrop = true;
  #gesturesEnabled = true;
  #rubberBand = true;
  #swipeThresholdPx = 80;
  #swipeVelocityPxPerSec = 500;
  #onOpenChange: ((open: boolean, reason: OpenChangeReason) => void) | undefined;
  #onDetentChange: ((index: number) => void) | undefined;
  #pointerDownInsidePanel = false;
  #atBoundary = false;
  #didDrag = false;
  #dragStart: BottomSheetDragStart | null = null;
  #lastMoveY = 0;
  #lastMoveTimestampMs = 0;
  #emaVelocityPxPerSec = 0;
  #lastReleaseVelocityPxPerMs = 0;
  #stopPendingDragWatch: (() => void) | null = null;
  #rearmTimer: ReturnType<typeof setTimeout> | null = null;
  #contentScrollNode: unknown = null;

  constructor(modelOrOpen?: BottomSheetModel | boolean, initialDetentIndex = 0) {
    const model =
      modelOrOpen instanceof BottomSheetModel
        ? modelOrOpen
        : new BottomSheetModel(modelOrOpen === true, initialDetentIndex);
    super(model);
  }

  static resolveDetents(detents?: readonly number[]): readonly number[] {
    return detents !== undefined && detents.length > 0 ? detents : defaultBottomSheetDetents;
  }

  static isScrollContainerAtTop(node: unknown): boolean {
    if (typeof node === "object" && node !== null && "scrollTop" in node) {
      const { scrollTop } = node;
      if (typeof scrollTop === "number") {
        return scrollTop <= 0;
      }
    }
    return true;
  }

  static #watchUncapturedPointer(
    pointerId: number,
    onMove: (event: PointerEvent) => void,
    onEnd: () => void,
  ): () => void {
    const hostDocument = DomInteractionController.getHostDocument();
    if (hostDocument === undefined) {
      return (): void => undefined;
    }
    const handleMove = (event: PointerEvent): void => {
      if (event.pointerId === pointerId) {
        onMove(event);
      }
    };
    const handleEnd = (event: PointerEvent): void => {
      if (event.pointerId === pointerId) {
        onEnd();
      }
    };
    hostDocument.addEventListener("pointermove", handleMove, true);
    hostDocument.addEventListener("pointerup", handleEnd, true);
    hostDocument.addEventListener("pointercancel", handleEnd, true);
    return (): void => {
      hostDocument.removeEventListener("pointermove", handleMove, true);
      hostDocument.removeEventListener("pointerup", handleEnd, true);
      hostDocument.removeEventListener("pointercancel", handleEnd, true);
    };
  }

  syncOptions(options: BottomSheetSyncOptions): void {
    this.#detents = BottomSheetController.resolveDetents(options.detents);
    this.#viewportHeight = options.viewportHeight > 0 ? options.viewportHeight : 800;
    this.#closeOnBackdrop = options.closeOnBackdrop;
    this.#gesturesEnabled = options.gesturesEnabled;
    this.#rubberBand = options.rubberBand;
    this.#swipeThresholdPx = options.swipeThresholdPx;
    this.#swipeVelocityPxPerSec = options.swipeVelocityPxPerSec;
    this.#onOpenChange = options.onOpenChange;
    this.#onDetentChange = options.onDetentChange;
    this.model.syncOpenAndDetents(options.open, this.#detents.length);
    if (!options.open && this.#dragStart !== null) {
      // The sheet was closed in the middle of a drag. The release may not reach it anymore.
      this.stopPendingDragWatch();
      this.#dragStart = null;
      this.#didDrag = false;
    }
  }

  setContentScrollNode(node: unknown): void {
    this.#contentScrollNode = node;
  }

  getSafeDetentIndex(): number {
    return BottomSheetModel.clampDetentIndex(this.getState().detentIndex, this.#detents.length);
  }

  getActiveDetent(): number {
    return this.#detents[this.getSafeDetentIndex()] ?? 0.5;
  }

  getSheetHeightPx(): number {
    return Math.round(this.#viewportHeight * this.getActiveDetent());
  }

  getLastReleaseVelocityPxPerMs(): number {
    return this.#lastReleaseVelocityPxPerMs;
  }

  requestClose(
    callbacks?: BottomSheetDragCallbacks,
    reason: OpenChangeReason = "close-button",
  ): void {
    this.model.closeSheet();
    callbacks?.onImpactMedium();
    this.#onOpenChange?.(false, reason);
  }

  commitDetentIndex(nextIndex: number, callbacks?: BottomSheetDragCallbacks): void {
    const previousIndex = this.getSafeDetentIndex();
    const clamped = this.model.setDetentIndex(nextIndex, this.#detents.length);
    if (clamped === 0 || clamped === this.#detents.length - 1) {
      callbacks?.onBoundary();
    } else {
      callbacks?.onSelection();
    }
    if (clamped !== previousIndex) {
      this.#onDetentChange?.(clamped);
    }
  }

  cycleDetent(callbacks?: BottomSheetDragCallbacks): void {
    if (this.#didDrag) {
      this.#didDrag = false;
      return;
    }
    const nextIndex = (this.getSafeDetentIndex() + 1) % this.#detents.length;
    this.commitDetentIndex(nextIndex, callbacks);
  }

  handleGrabKeyDown(event: BottomSheetKeyEvent, callbacks?: BottomSheetDragCallbacks): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const safeDetentIndex = this.getSafeDetentIndex();
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.commitDetentIndex(safeDetentIndex + 1, callbacks);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (safeDetentIndex === 0) {
        this.requestClose(callbacks);
        return;
      }
      this.commitDetentIndex(safeDetentIndex - 1, callbacks);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      this.commitDetentIndex(0, callbacks);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      this.commitDetentIndex(this.#detents.length - 1, callbacks);
    }
  }

  startSheetDrag(
    event: BottomSheetPointerEvent,
    fromContent: boolean,
    callbacks?: BottomSheetDragCallbacks,
  ): void {
    if (!this.#gesturesEnabled) {
      return;
    }
    if (fromContent && !BottomSheetController.isScrollContainerAtTop(this.#contentScrollNode)) {
      return;
    }
    if (!DragOwnershipController.take(event, "vertical")) {
      return;
    }
    this.#didDrag = false;
    this.#atBoundary = false;
    const now = Date.now();
    this.#dragStart = { y: event.clientY, timestampMs: now, fromContent };
    this.#lastMoveY = event.clientY;
    this.#lastMoveTimestampMs = now;
    this.#emaVelocityPxPerSec = 0;

    const zone = event.currentTarget;
    const pointerId = event.pointerId ?? 0;
    this.stopPendingDragWatch();
    this.#stopPendingDragWatch = BottomSheetController.#watchUncapturedPointer(
      pointerId,
      (nativeEvent) => {
        this.moveSheetDrag(
          {
            clientY: nativeEvent.clientY,
            pointerId,
            currentTarget: zone,
            nativeEvent,
            stopPropagation: (): void => undefined,
          },
          callbacks,
        );
        if (this.#didDrag || this.#dragStart === null) {
          this.stopPendingDragWatch();
        }
      },
      () => {
        this.stopPendingDragWatch();
        if (!this.#didDrag) {
          this.#dragStart = null;
        }
      },
    );
  }

  moveSheetDrag(event: BottomSheetPointerEvent, callbacks?: BottomSheetDragCallbacks): void {
    const start = this.#dragStart;
    if (start === null) {
      return;
    }
    const deltaY = event.clientY - start.y;
    if (
      start.fromContent &&
      deltaY < 0 &&
      !BottomSheetController.isScrollContainerAtTop(this.#contentScrollNode)
    ) {
      this.#dragStart = null;
      this.model.resetDrag();
      return;
    }
    if (!this.#didDrag) {
      if (DragOwnershipController.isCapturedInside(event)) {
        this.#dragStart = null;
        return;
      }
      if (Math.abs(deltaY) <= BottomSheetController.DRAG_ACTIVATION_PX) {
        return;
      }
      if (DragOwnershipController.scrollsInside(event, deltaY < 0 ? "up" : "down")) {
        this.#dragStart = null;
        return;
      }
      this.#didDrag = true;
      this.model.setDragging(true);
      DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    }

    const now = Date.now();
    const dtMs = now - this.#lastMoveTimestampMs;
    if (dtMs > 0) {
      const instantVelocity = ((event.clientY - this.#lastMoveY) / dtMs) * 1000;
      this.#emaVelocityPxPerSec =
        this.#emaVelocityPxPerSec === 0
          ? instantVelocity
          : this.#emaVelocityPxPerSec * 0.65 + instantVelocity * 0.35;
      this.#lastMoveTimestampMs = now;
    }
    this.#lastMoveY = event.clientY;

    const activeDetent = this.getActiveDetent();
    const minDetent = this.#detents[0] ?? 0.35;
    const maxDetent = this.#detents.at(-1) ?? 0.9;
    const candidateFraction = activeDetent - deltaY / this.#viewportHeight;

    if (candidateFraction > maxDetent) {
      if (!this.#atBoundary) {
        this.#atBoundary = true;
        callbacks?.onBoundary();
      }
      if (this.#rubberBand) {
        const overscrollPx = (candidateFraction - maxDetent) * this.#viewportHeight;
        this.model.setDragOffsetY(-Math.log1p(Math.abs(overscrollPx)) * 12);
      } else {
        this.model.setDragOffsetY((activeDetent - maxDetent) * this.#viewportHeight);
      }
      return;
    }

    if (candidateFraction < minDetent) {
      if (!this.#atBoundary) {
        this.#atBoundary = true;
        callbacks?.onBoundary();
      }
      if (this.#rubberBand) {
        const overscrollPx = (minDetent - candidateFraction) * this.#viewportHeight;
        const damped = GesturePhysicsController.computeRubberBandOffset({
          overscrollDistance: overscrollPx,
          dimension: this.getSheetHeightPx(),
        });
        this.model.setDragOffsetY(damped);
      } else {
        this.model.setDragOffsetY((activeDetent - minDetent) * this.#viewportHeight);
      }
      return;
    }

    this.#atBoundary = false;
    this.model.setDragOffsetY(deltaY);
  }

  endSheetDrag(event: BottomSheetPointerEvent, callbacks?: BottomSheetDragCallbacks): void {
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
    const start = this.#dragStart;
    this.#dragStart = null;
    this.#atBoundary = false;
    this.model.setDragging(false);
    if (start === null || !this.#didDrag) {
      return;
    }
    if (this.#rearmTimer !== null) {
      clearTimeout(this.#rearmTimer);
    }
    this.#rearmTimer = setTimeout(() => {
      this.#rearmTimer = null;
      this.#didDrag = false;
    }, 0);

    const activeDetent = this.getActiveDetent();
    const safeDetentIndex = this.getSafeDetentIndex();
    const deltaY = event.clientY - start.y;
    const elapsedSec = Math.max(0.016, (Date.now() - start.timestampMs) / 1000);
    const avgVelocityPxPerSec = deltaY / elapsedSec;
    const velocityPxPerSec =
      this.#emaVelocityPxPerSec !== 0 ? this.#emaVelocityPxPerSec : avgVelocityPxPerSec;
    this.#lastReleaseVelocityPxPerMs = velocityPxPerSec / 1000;
    const velocityFractionPerSec = -velocityPxPerSec / this.#viewportHeight;
    const currentFraction = activeDetent - deltaY / this.#viewportHeight;

    const projectedFraction = GesturePhysicsController.projectSnapVelocity({
      position: currentFraction,
      velocity: velocityFractionPerSec,
    });

    const minDetent = this.#detents[0] ?? 0.35;
    const meetsSwipeDismiss =
      safeDetentIndex === 0 &&
      (deltaY >= this.#swipeThresholdPx || velocityPxPerSec >= this.#swipeVelocityPxPerSec);

    if (projectedFraction < minDetent * 0.45 || meetsSwipeDismiss) {
      this.requestClose(callbacks, "swipe-dismiss");
      return;
    }

    const resolved = GesturePhysicsController.resolveDetentIndex({
      detents: this.#detents,
      position: currentFraction,
      velocity: velocityFractionPerSec,
    });
    this.model.setDragOffsetY(0);
    if (resolved >= 0) {
      this.commitDetentIndex(resolved, callbacks);
    }
  }

  cancelSheetDrag(event: BottomSheetPointerEvent): void {
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId);
    this.#dragStart = null;
    this.#didDrag = false;
    this.model.resetDrag();
  }

  handleBackdropPointerDown(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleBackdropClick(callbacks?: BottomSheetDragCallbacks): void {
    if (this.#pointerDownInsidePanel) {
      this.#pointerDownInsidePanel = false;
      return;
    }
    if (this.#closeOnBackdrop) {
      this.requestClose(callbacks, "outside-press");
    }
  }

  handleSheetPointerDown(): void {
    this.#pointerDownInsidePanel = true;
  }

  handleSheetClick(): void {
    this.#pointerDownInsidePanel = false;
  }

  stopPendingDragWatch(): void {
    this.#stopPendingDragWatch?.();
    this.#stopPendingDragWatch = null;
  }

  protected override onUnmount(): void {
    this.stopPendingDragWatch();
    if (this.#rearmTimer !== null) {
      clearTimeout(this.#rearmTimer);
      this.#rearmTimer = null;
    }
  }
}
