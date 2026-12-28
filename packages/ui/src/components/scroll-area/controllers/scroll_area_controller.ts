import { BrowserNodeGuard, PresentationController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { ScrollAreaModel } from "../models/scroll_area_model.js";
import { computeScrollEdgeState } from "../utils/compute_scroll_edge_state.js";

import type { ScrollAreaOptions } from "../types/scroll_area_options.js";
import type { ScrollAreaState } from "../types/scroll_area_state.js";
import type { ScrollMetricsInput } from "../types/scroll_metrics_input.js";
import type { ScrollPanPointerEvent } from "../types/scroll_pan_pointer_event.js";
import type { ScrollPanSession } from "../types/scroll_pan_session.js";
import type { ScrollViewportNode } from "../types/scroll_viewport_node.js";

export class ScrollAreaController extends PresentationController<ScrollAreaState, ScrollAreaModel> {
  /** Pointer travel before a press turns into a pan, so plain clicks reach nested controls. */
  static readonly PAN_ACTIVATION_DISTANCE_PX = 4;

  #viewportElement: ScrollViewportNode | null = null;
  #panSession: ScrollPanSession | null = null;
  #onScrollOffsetChange: ScrollAreaOptions["onScrollOffsetChange"];

  constructor(modelOrOptions?: ScrollAreaModel | ScrollAreaOptions) {
    super(
      modelOrOptions instanceof ScrollAreaModel
        ? modelOrOptions
        : new ScrollAreaModel(modelOrOptions),
    );
    if (!(modelOrOptions instanceof ScrollAreaModel) && modelOrOptions !== undefined) {
      this.#onScrollOffsetChange = modelOrOptions.onScrollOffsetChange;
    }
  }

  static isScrollViewportNode(node: unknown): node is ScrollViewportNode {
    return (
      node !== null &&
      typeof node === "object" &&
      "scrollLeft" in node &&
      typeof node.scrollLeft === "number" &&
      "scrollTop" in node &&
      typeof node.scrollTop === "number" &&
      "scrollWidth" in node &&
      typeof node.scrollWidth === "number" &&
      "scrollHeight" in node &&
      typeof node.scrollHeight === "number" &&
      "clientWidth" in node &&
      typeof node.clientWidth === "number" &&
      "clientHeight" in node &&
      typeof node.clientHeight === "number"
    );
  }

  static #getRaf(): ((callback: () => void) => number) | undefined {
    if (
      "requestAnimationFrame" in globalThis &&
      typeof globalThis.requestAnimationFrame === "function"
    ) {
      return globalThis.requestAnimationFrame.bind(globalThis);
    }
    return undefined;
  }

  static #getCancelRaf(): ((id: number) => void) | undefined {
    if (
      "cancelAnimationFrame" in globalThis &&
      typeof globalThis.cancelAnimationFrame === "function"
    ) {
      return globalThis.cancelAnimationFrame.bind(globalThis);
    }
    return undefined;
  }

  syncOptions(options: ScrollAreaOptions): void {
    this.#onScrollOffsetChange = options.onScrollOffsetChange;
    this.model.syncOptions(options);
  }

  setViewportNode(node: unknown): void {
    this.#viewportElement = ScrollAreaController.isScrollViewportNode(node) ? node : null;
  }

  isAtTop(): boolean {
    return (this.#viewportElement?.scrollTop ?? 0) <= 0;
  }

  observeEdges(orientation: "vertical" | "horizontal" | "both"): () => void {
    const element = this.#viewportElement;
    if (element === null) {
      return (): void => undefined;
    }

    const measureEdges = (): void => {
      const next = computeScrollEdgeState(
        {
          offsetX: element.scrollLeft,
          offsetY: element.scrollTop,
          contentWidth: element.scrollWidth,
          contentHeight: element.scrollHeight,
          viewportWidth: element.clientWidth,
          viewportHeight: element.clientHeight,
        },
        orientation,
      );
      this.model.updateEdgeState(next);
    };

    const raf = ScrollAreaController.#getRaf();
    const cancelRaf = ScrollAreaController.#getCancelRaf();
    const frameId = raf !== undefined ? raf(measureEdges) : undefined;
    if (frameId === undefined) {
      queueMicrotask(measureEdges);
    }

    const ResizeObserverCtor =
      "ResizeObserver" in globalThis && typeof globalThis.ResizeObserver === "function"
        ? globalThis.ResizeObserver
        : undefined;

    if (ResizeObserverCtor !== undefined && BrowserNodeGuard.isElement(element)) {
      const observer = new ResizeObserverCtor(measureEdges);
      observer.observe(element);
      return (): void => {
        if (frameId !== undefined && cancelRaf !== undefined) {
          cancelRaf(frameId);
        }
        observer.disconnect();
      };
    }

    return (): void => {
      if (frameId !== undefined && cancelRaf !== undefined) {
        cancelRaf(frameId);
      }
    };
  }

  handleScroll(metrics: ScrollMetricsInput): void {
    // Keep the previous object when no edge flipped: scroll events must not re-render.
    const next = computeScrollEdgeState(metrics, this.getState().orientation);
    this.model.updateEdgeState(next);
    if (this.#onScrollOffsetChange !== undefined) {
      this.#onScrollOffsetChange({ x: metrics.offsetX, y: metrics.offsetY });
    }
  }

  static #takesDrag(
    event: ScrollPanPointerEvent,
    orientation: "vertical" | "horizontal" | "both",
  ): boolean {
    const axes: ReadonlyArray<"vertical" | "horizontal"> =
      orientation === "both" ? ["horizontal", "vertical"] : [orientation];
    return axes.every((axis) => DragOwnershipController.take(event, axis));
  }

  handlePanPointerDown(event: ScrollPanPointerEvent): void {
    const state = this.getState();
    // Touch already pans natively. For mouse / pen the pointer is only captured once the
    // press has travelled: capturing on press would swallow clicks on nested controls.
    if (
      state.canDragToPan &&
      this.#viewportElement !== null &&
      event.pointerType !== "touch" &&
      (event.button ?? 0) === 0 &&
      ScrollAreaController.#takesDrag(event, state.orientation)
    ) {
      this.#panSession = {
        pointerId: event.pointerId ?? 0,
        startX: event.clientX,
        startY: event.clientY,
        startScrollLeft: this.#viewportElement.scrollLeft,
        startScrollTop: this.#viewportElement.scrollTop,
        active: false,
      };
    }
  }

  handlePanPointerMove(event: ScrollPanPointerEvent): void {
    const session = this.#panSession;
    const viewport = this.#viewportElement;
    if (session?.pointerId !== (event.pointerId ?? 0) || viewport === null) {
      return;
    }
    if (
      !session.active &&
      (event.buttons === 0 || DragOwnershipController.isCapturedInside(event))
    ) {
      // The press ended outside the area; a later hover must not start panning.
      this.#panSession = null;
      return;
    }
    if (!session.active) {
      const travelled = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
      if (travelled < ScrollAreaController.PAN_ACTIVATION_DISTANCE_PX) {
        return;
      }
      session.active = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, session.pointerId);
      this.model.setIsPanning(true);
    }
    const { orientation } = this.getState();
    if (orientation === "horizontal" || orientation === "both") {
      viewport.scrollLeft = session.startScrollLeft - (event.clientX - session.startX);
    }
    if (orientation === "vertical" || orientation === "both") {
      viewport.scrollTop = session.startScrollTop - (event.clientY - session.startY);
    }
  }

  handlePanPointerEnd(event: ScrollPanPointerEvent): void {
    const session = this.#panSession;
    if (session?.pointerId === (event.pointerId ?? 0)) {
      this.#panSession = null;
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
      this.model.setIsPanning(false);
    }
  }
}
