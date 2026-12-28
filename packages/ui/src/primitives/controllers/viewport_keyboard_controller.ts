import { KeyboardHeightModel } from "../models/keyboard_height_model.js";
import { KeyboardHeightController } from "./keyboard_height_controller.js";

/** Reads the height of the on-screen keyboard from the part of a browser's window that is visible. */
export class ViewportKeyboardController {
  readonly #getFocused: () => unknown;
  #isClosing = false;

  constructor(getFocused: () => unknown) {
    this.#getFocused = getFocused;
  }

  readonly subscribe = (onChange: () => void): (() => void) => {
    const viewport = ViewportKeyboardController.#getView()?.visualViewport ?? null;
    if (viewport === null) {
      return (): void => undefined;
    }
    // The visible part first moves and then grows when the keyboard closes. Its sizes in between say
    // that the keyboard covers more than before, and a dialog would shrink for a moment.
    const handleChange = (): void => {
      this.#isClosing = !KeyboardHeightController.isKeyboardTarget(this.#getFocused());
      onChange();
    };
    viewport.addEventListener("resize", handleChange);
    viewport.addEventListener("scroll", handleChange);
    return (): void => {
      viewport.removeEventListener("resize", handleChange);
      viewport.removeEventListener("scroll", handleChange);
    };
  };

  readonly getHeight = (): number => {
    const view = ViewportKeyboardController.#getView();
    const viewport = view?.visualViewport ?? null;
    if (view === null || viewport === null || this.#isClosing) {
      return 0;
    }
    return KeyboardHeightController.computeVisualViewportHeight(
      KeyboardHeightController.readWindowHeight(view),
      viewport.height,
      viewport.offsetTop,
      viewport.scale,
    );
  };

  static readonly getServerHeight = (): number => 0;

  /** Whether the visitor types on keys that cover a part of the window. */
  static isShown(): boolean {
    const view = ViewportKeyboardController.#getView();
    const viewport = view?.visualViewport ?? null;
    return (
      view !== null &&
      viewport !== null &&
      KeyboardHeightModel.isKeyboardShown(
        KeyboardHeightController.readWindowHeight(view),
        viewport.height,
        viewport.scale,
      )
    );
  }

  static #getView(): Window | null {
    return "document" in globalThis ? globalThis.document.defaultView : null;
  }
}
