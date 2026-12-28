import { BaseModel, InputModalityModel } from "@voloux/ui/core";

import type { KeyboardHeightState } from "../types/keyboard_height_state.js";

export class KeyboardHeightModel extends BaseModel<KeyboardHeightState> {
  static readonly KEYBOARD_THRESHOLD_PX = 40;
  static readonly #ZOOMED_SCALE = 1.01;
  static readonly #SMALLEST_KEYBOARD_PX = 120;
  /** Elements that show a picker, or whose content the page cannot look into. */
  static readonly #OTHER_TARGETS: ReadonlySet<string> = new Set([
    "EMBED",
    "IFRAME",
    "OBJECT",
    "SELECT",
  ]);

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

  /**
   * Whether keys are on the screen. An iPad with a keyboard of its own only shows a bar for a
   * field, and where the visitor has moved the visible part to makes no difference.
   */
  static isKeyboardShown(innerHeight: number, viewportHeight: number, scale = 1): boolean {
    return innerHeight - viewportHeight * scale > KeyboardHeightModel.#SMALLEST_KEYBOARD_PX;
  }

  /**
   * Whether the on-screen keyboard can belong to the element that has the focus. Custom elements
   * count too, because a text field may hide in them.
   */
  static isKeyboardTarget(focused: unknown): boolean {
    if (typeof focused !== "object" || focused === null) {
      return false;
    }
    const tagName: unknown = Reflect.get(focused, "tagName");
    return (
      InputModalityModel.isTextInputLike(focused) ||
      (typeof tagName === "string" &&
        (tagName.includes("-") || KeyboardHeightModel.#OTHER_TARGETS.has(tagName.toUpperCase())))
    );
  }

  setHeight(height: number): void {
    const normalized = Number.isFinite(height) && height > 0 ? Math.round(height) : 0;
    this.updateState((prev) => (prev.height === normalized ? prev : { height: normalized }));
  }
}
