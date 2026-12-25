import { BaseController } from "@voloux/ui/core";

import { MeasuredViewModel } from "../models/measured_view_model.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { MeasuredViewState } from "../types/measured_view_state.js";
import type { WindowMeasurable } from "../types/window_measurable.js";

export class MeasuredViewController extends BaseController<MeasuredViewState, MeasuredViewModel> {
  constructor() {
    super(new MeasuredViewModel());
  }

  static isWindowMeasurable(node: unknown): node is WindowMeasurable {
    return (
      typeof node === "object" &&
      node !== null &&
      "measureInWindow" in node &&
      typeof node.measureInWindow === "function"
    );
  }

  static readRect(node: Element): BoundingRect {
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  }

  /**
   * Reports the place of an element in the window now and whenever it may have moved: after
   * scrolling, after a change of its size or of the window's size, and at the end of an animation
   * around it. Returns a function that stops the reports.
   */
  static watch(node: Element, onRect: (rect: BoundingRect) => void): () => void {
    const report = (): void => {
      onRect(MeasuredViewController.readRect(node));
    };
    report();

    const view = node.ownerDocument.defaultView;
    if (view === null) {
      return (): void => undefined;
    }
    let frame: number | null = null;
    const schedule = (): void => {
      frame ??= view.requestAnimationFrame(() => {
        frame = null;
        report();
      });
    };
    const handleMotionEnd = (event: Event): void => {
      if (event.target instanceof view.Node && event.target.contains(node)) {
        schedule();
      }
    };

    const observer = "ResizeObserver" in view ? new view.ResizeObserver(schedule) : null;
    observer?.observe(node);
    view.addEventListener("resize", schedule);
    view.addEventListener("scroll", schedule, { capture: true, passive: true });
    view.addEventListener("animationend", handleMotionEnd, true);
    view.addEventListener("transitionend", handleMotionEnd, true);

    return (): void => {
      if (frame !== null) {
        view.cancelAnimationFrame(frame);
      }
      observer?.disconnect();
      view.removeEventListener("resize", schedule);
      view.removeEventListener("scroll", schedule, true);
      view.removeEventListener("animationend", handleMotionEnd, true);
      view.removeEventListener("transitionend", handleMotionEnd, true);
    };
  }

  static resolveNativeRect(
    layout: BoundingRect,
    windowX: number,
    windowY: number,
    width: number,
    height: number,
  ): BoundingRect {
    return MeasuredViewModel.resolveNativeRect(layout, windowX, windowY, width, height);
  }

  /** Reports a new place, or any place when the app has asked for it with a new `measureKey`. */
  recordMeasurement(
    rect: BoundingRect,
    onMeasure?: (rect: BoundingRect) => void,
    isRequested = false,
  ): void {
    if (this.model.setRect(rect) || isRequested) {
      onMeasure?.(rect);
    }
  }
}
