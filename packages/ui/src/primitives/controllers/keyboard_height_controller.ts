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

  /**
   * The height that fixed elements stand in. Safari on an iPhone tells a smaller `innerHeight`
   * while it moves the page up for the keyboard, and only the page itself still knows its real
   * size. The page in turn does not count the room of a hidden address bar.
   */
  static readWindowHeight(view: Window): number {
    return Math.max(view.innerHeight, view.document.scrollingElement?.clientHeight ?? 0);
  }

  /** Whether the on-screen keyboard can belong to the element that has the focus. */
  static isKeyboardTarget(focused: unknown): boolean {
    return KeyboardHeightModel.isKeyboardTarget(focused);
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
