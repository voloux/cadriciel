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

  static resolveNativeRect(
    layout: BoundingRect,
    windowX: number,
    windowY: number,
    width: number,
    height: number,
  ): BoundingRect {
    return MeasuredViewModel.resolveNativeRect(layout, windowX, windowY, width, height);
  }

  recordMeasurement(rect: BoundingRect, onMeasure?: (rect: BoundingRect) => void): void {
    if (this.model.setRect(rect)) {
      onMeasure?.(rect);
    }
  }
}
