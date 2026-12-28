import { DomInteractionController } from "./dom_interaction_controller.js";

import type { ReleasedPointer } from "../types/released_pointer.js";

/**
 * Tells the click that a browser sends when a drag or a long press is released from clicks that are
 * meant. Those of a screen reader have no press before them, so the wait for the click has to end
 * by itself: it comes along with the release of a mouse, and a moment after that of a finger.
 */
export class ReleaseClickController {
  static readonly #FINGER_DELAY_MS = 500;

  #isExpected = false;
  #stopWaiting: (() => void) | null = null;

  /** Call this when a drag is released. */
  expect({ pointerType }: ReleasedPointer): void {
    this.end();
    this.#isExpected = true;
    const isFinger = pointerType !== undefined && pointerType !== "mouse";
    const timer = setTimeout(
      () => {
        this.end();
      },
      isFinger ? ReleaseClickController.#FINGER_DELAY_MS : 0,
    );
    this.#stopWaiting = (): void => {
      clearTimeout(timer);
    };
  }

  /** Call this when a press has become a long press. It may be released anywhere on the page. */
  expectAfterRelease(pointer: ReleasedPointer): void {
    this.end();
    this.#isExpected = true;
    this.#stopWaiting = DomInteractionController.watchPointerRelease(
      pointer.pointerId,
      () => {
        this.expect(pointer);
      },
      pointer.currentTarget,
    );
  }

  /** Whether a click is the expected one and has to be ignored. */
  consumeClick(): boolean {
    const isExpected = this.#isExpected;
    this.end();
    return isExpected;
  }

  /** Call this when the next press begins, and when the control goes away. */
  end(): void {
    this.#isExpected = false;
    this.#stopWaiting?.();
    this.#stopWaiting = null;
  }
}
