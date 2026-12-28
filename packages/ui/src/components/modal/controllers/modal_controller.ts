import { createOpenChangeDetails, DisclosureController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { ModalModel } from "../models/modal_model.js";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

import type { ModalDragCallbacks } from "../types/modal_drag_callbacks.js";
import type { ModalDragOffset } from "../types/modal_drag_offset.js";
import type { ModalHeaderDragSession } from "../types/modal_header_drag_session.js";
import type { ModalPointerEvent } from "../types/modal_pointer_event.js";
import type { ModalSyncOptions } from "../types/modal_sync_options.js";

export class ModalController extends DisclosureController {
  static readonly HEADER_DRAG_ACTIVATION_PX = 4;

  readonly #modalModel: ModalModel;
  #pointerDownInsidePanel = false;
  #headerDragSession: ModalHeaderDragSession | null = null;
  #stopHeaderDragWatch: (() => void) | null = null;
  #lastResizeClickMs = 0;
  #closeOnBackdrop = true;
  #closeOnEscape = true;
  #draggable = false;
  #doubleTapWindowMs = 300;
  #onOpenChange: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;

  constructor(modelOrOpen?: ModalModel | boolean) {
    const model =
      modelOrOpen instanceof ModalModel ? modelOrOpen : new ModalModel(modelOrOpen === true);
    super(model);
    this.#modalModel = model;
  }

  static computeRecessionScale(nestingDepth: number): number {
    return ModalModel.computeRecessionScale(nestingDepth);
  }

  static computeRecessionTranslateY(nestingDepth: number): number {
    return ModalModel.computeRecessionTranslateY(nestingDepth);
  }

  /**
   * Follows a pressed pointer that is not captured yet, wherever on the page it goes, and returns a
   * disposer. Only used until the press turns into a drag and the drag zone captures the pointer.
   */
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

  syncOptions(options: ModalSyncOptions): void {
    this.#closeOnBackdrop = options.closeOnBackdrop;
    this.#closeOnEscape = options.closeOnEscape;
    this.#draggable = options.draggable;
    this.#doubleTapWindowMs = options.doubleTapWindowMs;
    this.#onOpenChange = options.onOpenChange;
    this.#modalModel.syncOpen(options.open);
  }

  isModalOpen(): boolean {
    return this.#modalModel.isModalOpen();
  }

  requestClose(onTactile?: () => void, reason: OpenChangeReason = "close-button"): void {
    const details = createOpenChangeDetails(reason);
    this.#onOpenChange?.(false, details);
    if (details.isCanceled) {
      return;
    }
    onTactile?.();
    this.close(ModalModel.MODAL_ID);
  }

  handleBackdropPointerDown(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleBackdropClick(onTactile?: () => void): void {
    if (this.#pointerDownInsidePanel) {
      this.#pointerDownInsidePanel = false;
      return;
    }
    if (this.#closeOnBackdrop) {
      this.requestClose(onTactile, "backdrop-press");
    }
  }

  handleEscape(onTactile?: () => void): void {
    if (this.#closeOnEscape) {
      this.requestClose(onTactile, "escape-key");
    }
  }

  handlePanelPointerDown(): void {
    this.#pointerDownInsidePanel = true;
  }

  handlePanelClick(): void {
    this.#pointerDownInsidePanel = false;
  }

  handleResizeClick(now: number, onDoubleClick: () => void): void {
    if (now - this.#lastResizeClickMs <= Math.max(300, this.#doubleTapWindowMs)) {
      this.#lastResizeClickMs = 0;
      onDoubleClick();
      return;
    }
    this.#lastResizeClickMs = now;
  }

  startHeaderDrag(
    event: ModalPointerEvent,
    currentOffset: ModalDragOffset,
    callbacks: ModalDragCallbacks,
  ): void {
    if (!this.#draggable || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    const pointerId = event.pointerId ?? 0;
    this.#headerDragSession = {
      pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: currentOffset.x,
      originY: currentOffset.y,
      activated: false,
    };
    event.stopPropagation();

    // The pointer stays free until the press becomes a drag, so its first movement can land
    // outside the header. Follow it on the page; once captured the header receives everything.
    const header = event.currentTarget;
    this.stopHeaderDragWatch();
    this.#stopHeaderDragWatch = ModalController.#watchUncapturedPointer(
      pointerId,
      (nativeEvent) => {
        this.moveHeaderDrag(
          {
            clientX: nativeEvent.clientX,
            clientY: nativeEvent.clientY,
            pointerId,
            currentTarget: header,
            stopPropagation: (): void => undefined,
          },
          callbacks,
        );
        if (this.#headerDragSession?.activated !== false) {
          this.stopHeaderDragWatch();
        }
      },
      () => {
        this.stopHeaderDragWatch();
        if (this.#headerDragSession?.activated === false) {
          this.#headerDragSession = null;
        }
      },
    );
  }

  moveHeaderDrag(event: ModalPointerEvent, callbacks: ModalDragCallbacks): void {
    const session = this.#headerDragSession;
    const pointerId = event.pointerId ?? 0;
    if (session === null || session.pointerId !== pointerId) {
      return;
    }
    const deltaX = event.clientX - session.startX;
    const deltaY = event.clientY - session.startY;
    if (!session.activated) {
      if (Math.hypot(deltaX, deltaY) < ModalController.HEADER_DRAG_ACTIVATION_PX) {
        return;
      }
      // Capturing on pointerdown would retarget the close button's click to the header.
      session.activated = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
      callbacks.onDraggingChange(true);
      callbacks.onDragStartTactile();
    }
    callbacks.onOffsetChange({ x: session.originX + deltaX, y: session.originY + deltaY });
  }

  endHeaderDrag(event: ModalPointerEvent, callbacks: ModalDragCallbacks): void {
    const session = this.#headerDragSession;
    const pointerId = event.pointerId ?? 0;
    if (session === null || session.pointerId !== pointerId) {
      return;
    }
    this.#headerDragSession = null;
    if (!session.activated) {
      return;
    }
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, pointerId);
    callbacks.onDraggingChange(false);
    callbacks.onSnapTactile();
  }

  stopHeaderDragWatch(): void {
    this.#stopHeaderDragWatch?.();
    this.#stopHeaderDragWatch = null;
  }

  protected override onUnmount(): void {
    this.stopHeaderDragWatch();
  }
}
