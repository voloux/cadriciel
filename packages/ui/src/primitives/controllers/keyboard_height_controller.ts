import { BaseController } from "@voloux/ui/core";

import { KeyboardHeightModel } from "../models/keyboard_height_model.js";

import type { KeyboardHeightState } from "../types/keyboard_height_state.js";

export class KeyboardHeightController extends BaseController<
  KeyboardHeightState,
  KeyboardHeightModel
> {
  constructor(initialHeight = 0) {
    super(new KeyboardHeightModel(initialHeight));
  }

  static computeVisualViewportHeight(
    innerHeight: number,
    viewportHeight: number,
    offsetTop: number,
    scale = 1,
  ): number {
    return KeyboardHeightModel.computeVisualViewportDelta(
      innerHeight,
      viewportHeight,
      offsetTop,
      scale,
    );
  }

  setHeight(height: number): void {
    this.model.setHeight(height);
  }

  syncFromVisualViewport(innerHeight: number, viewportHeight: number, offsetTop: number): void {
    this.model.setHeight(
      KeyboardHeightModel.computeVisualViewportDelta(innerHeight, viewportHeight, offsetTop),
    );
  }
}
