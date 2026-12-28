import { KeyboardHeightController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { PagePosition } from "../types/page_position.js";

/**
 * Browsers on phones move the page to show a text field above the on-screen keyboard, also a page
 * that stands still behind a dialog. Safari leaves it there when the keyboard closes. This moves
 * the page back to its place, but never away from where the app has scrolled to in the meantime.
 */
export class PagePositionController {
  /** Safari moves the page about 100 ms after a field has got the focus. */
  static readonly #REVEAL_WINDOW_MS = 500;
  static #current: PagePositionController | null = null;

  readonly #document: Document;
  readonly #view: Window;
  readonly #viewport: VisualViewport;
  #home: PagePosition;
  #revealed: PagePosition | null = null;
  #revealUntilMs = 0;
  #isReleased = false;

  private constructor(hostDocument: Document, view: Window, viewport: VisualViewport) {
    this.#document = hostDocument;
    this.#view = view;
    this.#viewport = viewport;
    this.#home = this.#read();
    hostDocument.addEventListener("focusin", this.#handleFocusIn);
    hostDocument.addEventListener("scroll", this.#handleMove);
    viewport.addEventListener("resize", this.#handleMove);
    viewport.addEventListener("scroll", this.#handleMove);
  }

  /** Keeps the place of the page until the returned function is called. */
  static hold(hostDocument: Document): () => void {
    const view = hostDocument.defaultView;
    const viewport = view?.visualViewport ?? null;
    if (view === null || viewport === null) {
      return (): void => undefined;
    }
    const previous = PagePositionController.#current;
    if (previous !== null && previous.#document === hostDocument) {
      // One dialog follows another while the keyboard is still open.
      previous.#isReleased = false;
      previous.#followApp();
      return previous.#release;
    }
    if (previous !== null) {
      previous.#stop();
    }
    const held = new PagePositionController(hostDocument, view, viewport);
    PagePositionController.#current = held;
    return held.#release;
  }

  static #isSame(first: PagePosition, second: PagePosition): boolean {
    return (
      Math.abs(first.left - second.left) <= 1 &&
      Math.abs(first.top - second.top) <= 1 &&
      first.windowWidth === second.windowWidth
    );
  }

  readonly #release = (): void => {
    this.#isReleased = true;
    if (this.#revealed === null) {
      this.#stop();
    }
  };

  readonly #handleFocusIn = (): void => {
    if (this.#isTyping()) {
      this.#followApp();
      this.#revealUntilMs = Date.now() + PagePositionController.#REVEAL_WINDOW_MS;
    } else if (this.#isReleased) {
      // Before the browser scrolls to what gets the focus back, which was visible in the old place.
      this.#restore();
    }
  };

  readonly #handleMove = (): void => {
    if (!this.#isKeyboardOpen()) {
      // Earlier, while the keyboard slides away, Safari would move the dialog along with the page.
      this.#restore();
    } else if (!this.#isReleased && this.#isTyping() && Date.now() <= this.#revealUntilMs) {
      this.#revealed = this.#read();
    }
  };

  /** Takes the present place as the one to keep, unless only the browser has moved the page. */
  #followApp(): void {
    const position = this.#read();
    if (!PagePositionController.#isSame(position, this.#revealed ?? this.#home)) {
      this.#home = position;
      this.#revealed = null;
    }
  }

  #restore(): void {
    const revealed = this.#revealed;
    this.#revealed = null;
    if (
      revealed !== null &&
      revealed.windowWidth === this.#home.windowWidth &&
      PagePositionController.#isSame(revealed, this.#read())
    ) {
      this.#view.scrollTo({ behavior: "instant", left: this.#home.left, top: this.#home.top });
    }
    if (this.#isReleased) {
      this.#stop();
    }
  }

  #stop(): void {
    this.#document.removeEventListener("focusin", this.#handleFocusIn);
    this.#document.removeEventListener("scroll", this.#handleMove);
    this.#viewport.removeEventListener("resize", this.#handleMove);
    this.#viewport.removeEventListener("scroll", this.#handleMove);
    if (PagePositionController.#current === this) {
      PagePositionController.#current = null;
    }
  }

  #isTyping(): boolean {
    return KeyboardHeightController.isKeyboardTarget(
      DomInteractionController.getActiveElement(this.#document),
    );
  }

  #isKeyboardOpen(): boolean {
    const { height, scale } = this.#viewport;
    return (
      KeyboardHeightController.computeVisualViewportHeight(
        KeyboardHeightController.readWindowHeight(this.#view),
        height,
        0,
        scale,
      ) > 0
    );
  }

  #read(): PagePosition {
    const { innerWidth, scrollX, scrollY } = this.#view;
    return { left: scrollX, top: scrollY, windowWidth: innerWidth };
  }
}
