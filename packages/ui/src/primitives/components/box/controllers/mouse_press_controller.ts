import { BrowserNodeGuard } from "@voloux/ui/core";

import { DragOwnershipController } from "../../../controllers/drag_ownership_controller.js";
import { readEventPath } from "../../../utils/read_event_path.js";

import type { BoxPointerEvent } from "../types/box_pointer_event.js";
import type { MousePressHandlers } from "../types/mouse_press_handlers.js";

/**
 * Follows a mouse that was pressed on a box to its release, wherever it goes. Browsers do so for
 * fingers only. A quick mouse has left a small handle before it reports its first move, so a drag
 * would not begin. A release over a frame, or below a menu of the browser, is not reported at all,
 * so a drag would not end.
 */
export class MousePressController {
  static readonly #presses = new WeakMap<Element, MousePressController>();

  /** Moves that a handler has kept from the boxes around its own. */
  static readonly #stoppedMoves = new WeakSet<Event>();

  readonly #node: Element;
  readonly #press: BoxPointerEvent;
  readonly #pressPath: readonly unknown[];
  readonly #readHandlers: () => MousePressHandlers;
  #wasOutside = false;

  private constructor(
    node: Element,
    press: BoxPointerEvent,
    readHandlers: () => MousePressHandlers,
  ) {
    this.#node = node;
    this.#press = press;
    this.#pressPath = readEventPath(press);
    this.#readHandlers = readHandlers;
  }

  static follow(
    node: Element,
    press: BoxPointerEvent,
    readHandlers: () => MousePressHandlers,
  ): void {
    MousePressController.#presses.get(node)?.stop();
    if (press.button === 0 && press.pointerId !== undefined && press.pointerType !== "touch") {
      new MousePressController(node, press, readHandlers).#start();
    }
  }

  stop(): void {
    const { ownerDocument } = this.#node;
    MousePressController.#presses.delete(this.#node);
    ownerDocument.removeEventListener("pointermove", this.#handleMove, true);
    ownerDocument.removeEventListener("pointerup", this.#handleEnd, true);
    ownerDocument.removeEventListener("pointercancel", this.#handleEnd, true);
    ownerDocument.removeEventListener("contextmenu", this.#handleMenu, true);
  }

  #start(): void {
    const { ownerDocument } = this.#node;
    MousePressController.#presses.set(this.#node, this);
    ownerDocument.addEventListener("pointermove", this.#handleMove, true);
    ownerDocument.addEventListener("pointerup", this.#handleEnd, true);
    ownerDocument.addEventListener("pointercancel", this.#handleEnd, true);
    ownerDocument.addEventListener("contextmenu", this.#handleMenu, true);
  }

  readonly #handleMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.#press.pointerId) {
      return;
    }
    if (!this.#node.isConnected) {
      this.stop();
    } else if (DragOwnershipController.isReleased(event)) {
      this.#cancel(event);
    } else if (
      !this.#isInside(event) &&
      !this.#isTaken(event) &&
      !MousePressController.#stoppedMoves.has(event)
    ) {
      this.#wasOutside = true;
      this.#readHandlers().onPointerMove?.(this.#describe(event));
    }
  };

  readonly #handleEnd = (event: PointerEvent): void => {
    if (event.pointerId !== this.#press.pointerId) {
      return;
    }
    if (this.#isInside(event)) {
      this.stop();
    } else if (!this.#isTaken(event)) {
      this.#cancel(event);
    }
  };

  /** A click with Ctrl on a Mac is a press of the main button, but its release goes to the menu. */
  readonly #handleMenu = (event: MouseEvent): void => {
    this.#cancel(event);
  };

  #cancel(event: MouseEvent): void {
    this.stop();
    if (!this.#node.isConnected) {
      return;
    }
    this.#readHandlers().onPointerCancel?.(this.#describe(event));
    // The browser reported that the mouse left before the moves outside, and does not repeat it.
    if (this.#wasOutside && !this.#isInside(event)) {
      this.#readHandlers().onPointerLeave?.(this.#describe(event));
    }
  }

  #isInside(event: Event): boolean {
    return event.composedPath().includes(this.#node);
  }

  /** Whether another element has captured the mouse, such as a container that is swiped. */
  #isTaken({ pointerId, target }: PointerEvent): boolean {
    return BrowserNodeGuard.isElement(target) && target.hasPointerCapture(pointerId);
  }

  #describe(
    event: MouseEvent,
  ): BoxPointerEvent & {
    readonly altKey: boolean;
    readonly nativeEvent: { readonly composedPath: () => readonly unknown[] };
  } {
    const { altKey, button, buttons, clientX, clientY, shiftKey, timeStamp } = event;
    return {
      altKey,
      button,
      buttons,
      clientX,
      clientY,
      currentTarget: this.#node,
      // As for a finger, a move belongs to what was pressed and not to what is below it now.
      nativeEvent: { composedPath: (): readonly unknown[] => this.#pressPath },
      pointerId: this.#press.pointerId,
      pointerType: this.#press.pointerType,
      shiftKey,
      timeStamp,
      preventDefault: (): void => {
        event.preventDefault();
      },
      stopPropagation: (): void => {
        MousePressController.#stoppedMoves.add(event);
      },
    };
  }
}
