import { BaseModel } from "@voloux/ui/core";

import type { KeyboardHeightState } from "../types/keyboard_height_state.js";

export class KeyboardHeightModel extends BaseModel<KeyboardHeightState> {
  static readonly KEYBOARD_THRESHOLD_PX = 40;

  constructor(initialHeight = 0) {
    super({ height: initialHeight });
  }

  static computeVisualViewportDelta(
    innerHeight: number,
    viewportHeight: number,
    offsetTop: number,
  ): number {
    const diff = innerHeight - viewportHeight - offsetTop;
    return diff > KeyboardHeightModel.KEYBOARD_THRESHOLD_PX ? Math.round(diff) : 0;
  }

  setHeight(height: number): void {
    const normalized = Number.isFinite(height) && height > 0 ? Math.round(height) : 0;
    this.updateState((prev) => (prev.height === normalized ? prev : { height: normalized }));
  }
}
