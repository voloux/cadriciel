import { BaseModel } from "@voloux/ui/core";

import type { KeyboardHeightState } from "../types/keyboard_height_state.js";

export class KeyboardHeightModel extends BaseModel<KeyboardHeightState> {
  static readonly KEYBOARD_THRESHOLD_PX = 40;
  static readonly #ZOOMED_SCALE = 1.01;

  constructor(initialHeight = 0) {
    super({ height: initialHeight });
  }

  /**
   * How much of the window the keyboard covers. A page zoomed in with two fingers shows only a part
   * of the window as well, and the visitor moves that part: only its real size tells the keyboard.
   */
  static computeVisualViewportDelta(
    innerHeight: number,
    viewportHeight: number,
    offsetTop: number,
    scale = 1,
  ): number {
    const isZoomed = scale > KeyboardHeightModel.#ZOOMED_SCALE;
    const diff = isZoomed
      ? innerHeight - viewportHeight * scale
      : innerHeight - viewportHeight - offsetTop;
    return diff > KeyboardHeightModel.KEYBOARD_THRESHOLD_PX ? Math.round(diff) : 0;
  }

  setHeight(height: number): void {
    const normalized = Number.isFinite(height) && height > 0 ? Math.round(height) : 0;
    this.updateState((prev) => (prev.height === normalized ? prev : { height: normalized }));
  }
}
