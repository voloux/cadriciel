import { InputModalityModel } from "@voloux/ui/core";

import type { SwipeDirection } from "../types/swipe_direction.js";

/**
 * Decides who a drag belongs to where a control that is dragged, such as a slider, sits inside of a
 * container that can be swiped, and where the browser would scroll instead.
 */
export class DragOwnershipController {
  /** Movement in px after which the direction of a finger is known. */
  static readonly #DIRECTION_DISTANCE_PX = 3;

  /** Elements that the browser lets people drag without a `touch-action` that says so. */
  static readonly #DRAGGED_BY_BROWSER = 'input[type="range"], audio[controls], video[controls]';

  /** The `touch-action` values that leave an axis to the browser. */
  static readonly #SCROLLED_AXES = {
    horizontal: ["pan-x", "pan-left", "pan-right"],
    vertical: ["pan-y", "pan-up", "pan-down"],
  } as const;

  /** The elements that handle a drag along an axis, by the event of the browser that started it. */
  static readonly #owners = new WeakMap<object, Map<"horizontal" | "vertical", unknown>>();

  /** The elements that have captured a pointer, by its id. */
  static readonly #captors = new Map<number, unknown>();

  /**
   * Takes a drag along the axis for the element that handles the press. Returns `false` when it
   * belongs to something inside of the element: a control that handles such drags itself, another
   * container that has taken it, or text that the mouse selects.
   *
   * Controls say which drags they handle with `touchAction`, as they do for the browser: `none` for
   * all of them, `pan-y` for horizontal ones, and `pan-x` for vertical ones. Containers whose text
   * is not meant to be selected say so with `userSelect: "none"`.
   */
  static take(event: object, axis: "horizontal" | "vertical"): boolean {
    const nativeEvent = DragOwnershipController.#readNativeEvent(event);
    const path = DragOwnershipController.#readPath(nativeEvent);
    const handler: unknown = Reflect.get(event, "currentTarget");
    const handlerIndex = path.indexOf(handler);
    // React also passes on events from portals, whose content is somewhere else on the screen.
    const isFromPortal =
      path.length > 0 && handlerIndex === -1 && typeof handler === "object" && handler !== null;
    const button: unknown = Reflect.get(event, "button");
    const owners =
      DragOwnershipController.#owners.get(nativeEvent) ??
      new Map<"horizontal" | "vertical", unknown>();
    const isTaken = owners.has(axis) && owners.get(axis) !== handler;

    if (
      isTaken ||
      isFromPortal ||
      (typeof button === "number" && button > 0) ||
      DragOwnershipController.isCapturedInside(event) ||
      path
        .slice(0, Math.max(0, handlerIndex))
        .some((node) => DragOwnershipController.#isDraggedItself(node, axis)) ||
      DragOwnershipController.#isTextSelection(event, nativeEvent, path[0])
    ) {
      return false;
    }
    owners.set(axis, handler);
    DragOwnershipController.#owners.set(nativeEvent, owners);
    DragOwnershipController.#stopBrowserDrags(handler);
    return true;
  }

  /** Whether an element with this `touch-action` handles drags along the axis itself. */
  static claimsAxis(touchAction: string, axis: "horizontal" | "vertical"): boolean {
    const values = touchAction.split(" ");
    const scrolled: readonly string[] = DragOwnershipController.#SCROLLED_AXES[axis];
    return (
      values.some(
        (value) => value === "none" || value === "pinch-zoom" || value.startsWith("pan-"),
      ) && !values.some((value) => scrolled.includes(value))
    );
  }

  /** Remembers that an element has captured a pointer, for the containers around it. */
  static recordCapture(target: unknown, pointerId: number): void {
    for (const [id, captor] of DragOwnershipController.#captors) {
      if (!DragOwnershipController.#hasCapture(captor, id)) {
        DragOwnershipController.#captors.delete(id);
      }
    }
    DragOwnershipController.#captors.set(pointerId, target);
    DragOwnershipController.#stopBrowserDrags(target);
  }

  /**
   * Whether something inside of the element that handles the event has captured the pointer, such
   * as an item that is dragged after a long press. A swipe that has not begun yet ends then.
   */
  static isCapturedInside(event: object): boolean {
    const handler: unknown = Reflect.get(event, "currentTarget");
    const pointerId: unknown = Reflect.get(event, "pointerId");
    if (!DragOwnershipController.#isElement(handler) || typeof pointerId !== "number") {
      return false;
    }
    const captor = DragOwnershipController.#captors.get(pointerId);
    return (
      DragOwnershipController.#isElement(captor) &&
      captor !== handler &&
      handler.contains(captor) &&
      DragOwnershipController.#hasCapture(captor, pointerId)
    );
  }

  /**
   * Whether an event was sent to the element that handles it instead of to something inside of it.
   * A container that captures a finger takes it from the pressed element inside, and the
   * `lostpointercapture` event of that element reaches the container as well.
   */
  static isOwnEvent(event: object): boolean {
    const target: unknown = Reflect.get(event, "target");
    return target === undefined || target === Reflect.get(event, "currentTarget");
  }

  /** Whether the mouse button was released where no event could report it, such as in a frame. */
  static isReleased(event: object): boolean {
    return Reflect.get(event, "pointerType") === "mouse" && Reflect.get(event, "buttons") === 0;
  }

  /** Whether a finger that moves this way can still scroll what is under it or an area around it. */
  static canScroll(event: object, direction: SwipeDirection): boolean {
    const path = DragOwnershipController.#readPath(DragOwnershipController.#readNativeEvent(event));
    return path.some(
      (node) =>
        DragOwnershipController.#isElement(node) &&
        DragOwnershipController.#hasRoom(node, direction),
    );
  }

  /**
   * Keeps the browser from scrolling while a finger is on an element that handles its moves: always
   * while it `holdsTouch`, and otherwise in the `swipeDirections`, unless something under the
   * finger can still be scrolled that way.
   */
  static watchTouches(
    node: HTMLElement,
    readOptions: () => {
      readonly holdsTouch?: boolean | undefined;
      readonly swipeDirections?: readonly SwipeDirection[] | undefined;
    },
  ): () => void {
    let start: Touch | undefined;
    let isSwipe: boolean | undefined;

    const handleTouchStart = (event: TouchEvent): void => {
      start = event.touches.length === 1 ? event.touches[0] : undefined;
      isSwipe = undefined;
    };
    const handleTouchEnd = (): void => {
      start = undefined;
    };
    const handleContextMenu = (event: Event): void => {
      // The long press picks up the element instead of opening the menu of a link or an image in it.
      if (start !== undefined && readOptions().holdsTouch !== undefined) {
        event.preventDefault();
      }
    };
    const handleTouchMove = (event: TouchEvent): void => {
      const { holdsTouch, swipeDirections = [] } = readOptions();
      const touch = event.touches[0];
      if (holdsTouch !== true && start !== undefined && touch !== undefined) {
        const dx = touch.clientX - start.clientX;
        const dy = touch.clientY - start.clientY;
        if (
          isSwipe === undefined &&
          Math.max(Math.abs(dx), Math.abs(dy)) >= DragOwnershipController.#DIRECTION_DISTANCE_PX
        ) {
          const direction = DragOwnershipController.#resolveDirection(dx, dy);
          isSwipe =
            swipeDirections.includes(direction) &&
            !DragOwnershipController.canScroll(event, direction) &&
            !DragOwnershipController.#readPath(event).some(
              (element) =>
                DragOwnershipController.#isElement(element) &&
                element.matches(DragOwnershipController.#DRAGGED_BY_BROWSER),
            );
        }
      }
      const isSingleTouch = start !== undefined && event.touches.length === 1;
      if ((holdsTouch === true || (isSwipe === true && isSingleTouch)) && event.cancelable) {
        event.preventDefault();
      }
    };

    node.addEventListener("touchstart", handleTouchStart, { passive: true });
    node.addEventListener("touchmove", handleTouchMove, { passive: false });
    node.addEventListener("touchend", handleTouchEnd);
    node.addEventListener("touchcancel", handleTouchEnd);
    node.addEventListener("contextmenu", handleContextMenu);
    return (): void => {
      node.removeEventListener("touchstart", handleTouchStart);
      node.removeEventListener("touchmove", handleTouchMove);
      node.removeEventListener("touchend", handleTouchEnd);
      node.removeEventListener("touchcancel", handleTouchEnd);
      node.removeEventListener("contextmenu", handleContextMenu);
    };
  }

  /**
   * Browsers drag images and links themselves, which ends every other drag. They leave them alone
   * until the pointer is released, unless an app has made something `draggable` on purpose.
   */
  static #stopBrowserDrags(handler: unknown): void {
    const view = DragOwnershipController.#isElement(handler)
      ? handler.ownerDocument.defaultView
      : null;
    if (view === null) {
      return;
    }
    const handleDragStart = (event: DragEvent): void => {
      const { target } = event;
      const isMadeDraggable =
        DragOwnershipController.#isElement(target) && target.getAttribute("draggable") === "true";
      if (!isMadeDraggable) {
        event.preventDefault();
      }
    };
    const stop = (): void => {
      view.removeEventListener("dragstart", handleDragStart, { capture: true });
      view.removeEventListener("pointerup", stop, { capture: true });
      view.removeEventListener("pointercancel", stop, { capture: true });
    };
    view.addEventListener("dragstart", handleDragStart, { capture: true });
    view.addEventListener("pointerup", stop, { capture: true });
    view.addEventListener("pointercancel", stop, { capture: true });
  }

  static #isElement(node: unknown): node is Element {
    return typeof node === "object" && node !== null && Reflect.get(node, "nodeType") === 1;
  }

  static #hasCapture(node: unknown, pointerId: number): boolean {
    return (
      DragOwnershipController.#isElement(node) &&
      typeof Reflect.get(node, "hasPointerCapture") === "function" &&
      node.hasPointerCapture(pointerId)
    );
  }

  static #readNativeEvent(event: object): object {
    const nativeEvent: unknown = Reflect.get(event, "nativeEvent");
    return typeof nativeEvent === "object" && nativeEvent !== null ? nativeEvent : event;
  }

  /** The elements under the pointer, from the innermost one to the page. Empty on React Native. */
  static #readPath(nativeEvent: object): readonly unknown[] {
    const composedPath: unknown = Reflect.get(nativeEvent, "composedPath");
    const path: unknown =
      typeof composedPath === "function" ? Reflect.apply(composedPath, nativeEvent, []) : [];
    return Array.isArray(path) ? path : [];
  }

  static #isDraggedItself(node: unknown, axis: "horizontal" | "vertical"): boolean {
    if (!DragOwnershipController.#isElement(node)) {
      return false;
    }
    const style = node.ownerDocument.defaultView?.getComputedStyle(node);
    return (
      DragOwnershipController.claimsAxis(style?.touchAction ?? "", axis) ||
      node.matches(DragOwnershipController.#DRAGGED_BY_BROWSER)
    );
  }

  /** Dragging the mouse over text selects it, as everywhere in a browser. */
  static #isTextSelection(event: object, nativeEvent: object, pressed: unknown): boolean {
    const pointerType: unknown =
      Reflect.get(event, "pointerType") ?? Reflect.get(nativeEvent, "pointerType");
    if (pointerType !== "mouse" || !DragOwnershipController.#isElement(pressed)) {
      return false;
    }
    if (InputModalityModel.isTextInputLike(pressed)) {
      return true;
    }
    const hasText = [...pressed.childNodes].some(
      (child) => child.nodeType === 3 && (child.nodeValue ?? "").trim() !== "",
    );
    if (!hasText || pressed.closest("button") !== null) {
      return false;
    }
    const style = pressed.ownerDocument.defaultView?.getComputedStyle(pressed);
    return ["user-select", "-webkit-user-select"].every(
      (name) => style?.getPropertyValue(name) !== "none",
    );
  }

  static #resolveDirection(dx: number, dy: number): SwipeDirection {
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? "right" : "left";
    }
    return dy > 0 ? "down" : "up";
  }

  /** Whether an area can be scrolled and has more content on the side that such a swipe uncovers. */
  static #hasRoom(node: Element, direction: SwipeDirection): boolean {
    const { body, defaultView, documentElement } = node.ownerDocument;
    if (defaultView === null) {
      return false;
    }
    if (node === documentElement && (defaultView.visualViewport?.scale ?? 1) > 1.01) {
      // People move around on a page that they have enlarged with two fingers.
      return true;
    }

    const isVertical = direction === "up" || direction === "down";
    const room = isVertical
      ? node.scrollHeight - node.clientHeight
      : node.scrollWidth - node.clientWidth;
    if (room < 1 || !DragOwnershipController.#scrolls(node, isVertical, defaultView, body)) {
      return false;
    }

    // Areas that start at the right or at the bottom count from 0 to negative positions.
    const style = defaultView.getComputedStyle(node);
    const isReversed = isVertical
      ? style.flexDirection === "column-reverse"
      : style.direction === "rtl";
    const position = (isVertical ? node.scrollTop : node.scrollLeft) + (isReversed ? room : 0);
    return direction === "down" || direction === "right" ? position >= 1 : room - position >= 1;
  }

  static #scrolls(node: Element, isVertical: boolean, view: Window, body: Element): boolean {
    const readOverflow = (element: Element): string => {
      const style = view.getComputedStyle(element);
      return isVertical ? style.overflowY : style.overflowX;
    };
    const root = node.ownerDocument.documentElement;
    if (node === root) {
      // The page scrolls unless it is locked, for example while a dialog is open.
      return ![root, body].some((element) => ["hidden", "clip"].includes(readOverflow(element)));
    }
    if (node === body && readOverflow(root) === "visible") {
      return false;
    }
    return (
      ["auto", "scroll"].includes(readOverflow(node)) || (!isVertical && node.matches("input"))
    );
  }
}
