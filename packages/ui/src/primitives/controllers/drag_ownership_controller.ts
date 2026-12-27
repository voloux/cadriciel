import {
  BrowserNodeGuard,
  InputModalityController,
  InputModalityModel,
  NestedEventGuard,
  TouchActionResolver,
} from "@voloux/ui/core";

import { readEventPath } from "../utils/read_event_path.js";

import type { SwipeDirection } from "@voloux/ui/core";

/**
 * Decides who a drag belongs to where a control that is dragged, such as a slider, sits inside of a
 * container that can be swiped, and where the browser would scroll instead.
 */
export class DragOwnershipController {
  /** Movement in px after which the direction of a finger is known. */
  static readonly #DIRECTION_DISTANCE_PX = 3;

  /** A hand is never quite still, so a press that moves less than this in px is a click. */
  static readonly #CLICK_DISTANCE_PX = 6;

  /** Elements that the browser lets people drag without a `touch-action` that says so. */
  static readonly #DRAGGED_BY_BROWSER = 'input[type="range"], audio[controls], video[controls]';

  /** The elements that handle a drag along an axis, by the event of the browser that started it. */
  static readonly #owners = new WeakMap<object, Map<"horizontal" | "vertical", unknown>>();

  /** The elements that have captured a pointer, by its id. */
  static readonly #captors = new Map<number, unknown>();

  /**
   * Takes a drag along the axis for the element that handles the press. Returns `false` when it
   * belongs to something inside of the element: a control that handles such drags itself, another
   * container that has taken it, a panel that is open there, or text that the mouse selects.
   *
   * Controls say which drags they handle with `touchAction`, as they do for the browser: `none` for
   * all of them, `pan-y` for horizontal ones, and `pan-x` for vertical ones. Containers whose text
   * is not meant to be selected say so with `userSelect: "none"`.
   */
  static take(event: object, axis: "horizontal" | "vertical"): boolean {
    const nativeEvent = DragOwnershipController.#readNativeEvent(event);
    const path = readEventPath(event);
    const handler: unknown = Reflect.get(event, "currentTarget");
    const handlerIndex = path.indexOf(handler);
    // React also passes on events from portals, whose content is somewhere else on the screen.
    const isFromPortal =
      path.length > 0 && handlerIndex === -1 && typeof handler === "object" && handler !== null;
    const owners =
      DragOwnershipController.#owners.get(nativeEvent) ??
      new Map<"horizontal" | "vertical", unknown>();
    const isTaken = owners.has(axis) && owners.get(axis) !== handler;

    if (
      isTaken ||
      isFromPortal ||
      NestedEventGuard.isFromPanel(event) ||
      DragOwnershipController.isSecondaryPress(event) ||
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

  /** Remembers that an element has captured a pointer, for the containers around it. */
  static recordCapture(target: unknown, pointerId: number): void {
    for (const [id, captor] of DragOwnershipController.#captors) {
      if (!DragOwnershipController.#hasCapture(captor, id)) {
        DragOwnershipController.#captors.delete(id);
      }
    }
    DragOwnershipController.#captors.set(pointerId, target);
    DragOwnershipController.#stopBrowserDrags(target);
    DragOwnershipController.#ignoreClickOfDrag(target, pointerId);
  }

  /**
   * Whether something inside of the element that handles the event has captured the pointer, such
   * as an item that is dragged after a long press. A swipe that has not begun yet ends then.
   */
  static isCapturedInside(event: object): boolean {
    const handler: unknown = Reflect.get(event, "currentTarget");
    const pointerId: unknown = Reflect.get(event, "pointerId");
    if (typeof pointerId !== "number") {
      return false;
    }
    const captor = DragOwnershipController.#captors.get(pointerId);
    if (captor === handler || !DragOwnershipController.#hasCapture(captor, pointerId)) {
      return false;
    }
    if (DragOwnershipController.#isElement(handler)) {
      return DragOwnershipController.#isElement(captor) && handler.contains(captor);
    }
    const path = readEventPath(event);
    return path.slice(0, Math.max(0, path.indexOf(handler))).includes(captor);
  }

  /**
   * Whether the pointer still belongs to the element that handles the event, or to something inside
   * of it. When a container takes a finger from what was pressed inside of it, Safari on an iPhone
   * reports that the finger has left all of them. Other browsers name the container as its new
   * place, and only what was pressed is left.
   */
  static isHeld(event: object): boolean {
    const pointerId: unknown = Reflect.get(event, "pointerId");
    return (
      typeof pointerId === "number" &&
      (DragOwnershipController.#hasCapture(Reflect.get(event, "currentTarget"), pointerId) ||
        DragOwnershipController.isCapturedInside(event))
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

  /** Whether another button than the main one was pressed, which opens a menu and drags nothing. */
  static isSecondaryPress(event: object): boolean {
    const button: unknown = Reflect.get(event, "button");
    return typeof button === "number" && button > 0;
  }

  /** Whether the mouse button was released where no event could report it, such as in a frame. */
  static isReleased(event: object): boolean {
    return Reflect.get(event, "pointerType") === "mouse" && Reflect.get(event, "buttons") === 0;
  }

  /** Whether a finger that moves this way can still scroll what is under it or an area around it. */
  static canScroll(event: object, direction: SwipeDirection): boolean {
    return readEventPath(event).some((node) => DragOwnershipController.#gives(node, direction));
  }

  /**
   * Whether a finger that starts to move this way scrolls something inside of the element that
   * handles the event, or the element itself. The element must stay where it is then: Safari on an
   * iPhone stops scrolling when something around the scrolled area is moved.
   */
  static scrollsInside(event: object, direction: SwipeDirection): boolean {
    const pointerType: unknown =
      Reflect.get(event, "pointerType") ??
      Reflect.get(DragOwnershipController.#readNativeEvent(event), "pointerType");
    if (pointerType === "mouse") {
      return false;
    }
    const axis = direction === "left" || direction === "right" ? "horizontal" : "vertical";
    const handler: unknown = Reflect.get(event, "currentTarget");
    const path = readEventPath(event);
    const inside = path.slice(0, Math.max(0, path.indexOf(handler)));
    return (
      inside.some((node) => DragOwnershipController.#gives(node, direction)) ||
      (path.includes(handler) &&
        !DragOwnershipController.#isDraggedItself(handler, axis) &&
        DragOwnershipController.#gives(handler, direction))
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
      const isOwn = event.touches.length === 1 && !NestedEventGuard.isFromPanel(event);
      start = isOwn ? event.touches[0] : undefined;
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
            !readEventPath(event).some(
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

  /**
   * Browsers end a drag with a click on the element that has captured the pointer, wherever it is
   * released, and everything around that element would be pressed. Elements that capture a pointer
   * that has moved already drag something. Others may only have been clicked.
   */
  static #ignoreClickOfDrag(captor: unknown, pointerId: number): void {
    const view = DragOwnershipController.#isElement(captor)
      ? captor.ownerDocument.defaultView
      : null;
    if (view === null) {
      return;
    }
    const isDrag = InputModalityController.getPressDistance() > 0;
    const handleRelease = (event: PointerEvent): void => {
      const distance = InputModalityController.getPressDistance();
      if (
        event.pointerId === pointerId &&
        (isDrag || distance > DragOwnershipController.#CLICK_DISTANCE_PX)
      ) {
        view.addEventListener("click", DragOwnershipController.#ignoreClick, { capture: true });
      }
    };
    // The next press has a click of its own.
    const stop = (): void => {
      view.removeEventListener("pointerup", handleRelease, { capture: true });
      view.removeEventListener("click", DragOwnershipController.#ignoreClick, { capture: true });
      view.removeEventListener("pointerdown", stop, { capture: true });
    };
    view.addEventListener("pointerup", handleRelease, { capture: true });
    view.addEventListener("pointerdown", stop, { capture: true });
  }

  static readonly #ignoreClick = (event: MouseEvent): void => {
    // Clicks of the keyboard, of a screen reader, and of a script are meant.
    if (event.isTrusted && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  static #isElement(node: unknown): node is Element {
    return BrowserNodeGuard.isElement(node);
  }

  static #hasCapture(node: unknown, pointerId: number): boolean {
    return DragOwnershipController.#call(node, "hasPointerCapture", pointerId) === true;
  }

  static #call(node: unknown, name: string, argument: unknown): unknown {
    const method: unknown =
      typeof node === "object" && node !== null ? Reflect.get(node, name) : undefined;
    return typeof method === "function" ? Reflect.apply(method, node, [argument]) : undefined;
  }

  static #readNativeEvent(event: object): object {
    const nativeEvent: unknown = Reflect.get(event, "nativeEvent");
    return typeof nativeEvent === "object" && nativeEvent !== null ? nativeEvent : event;
  }

  static #isDraggedItself(node: unknown, axis: "horizontal" | "vertical"): boolean {
    if (!DragOwnershipController.#isElement(node)) {
      const touchAction: unknown =
        typeof node === "object" && node !== null ? Reflect.get(node, "touchAction") : undefined;
      return typeof touchAction === "string" && TouchActionResolver.claimsAxis(touchAction, axis);
    }
    const style = node.ownerDocument.defaultView?.getComputedStyle(node);
    return (
      TouchActionResolver.claimsAxis(style?.touchAction, axis) ||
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
    return DragOwnershipController.#isSelectable(pressed);
  }

  /** Firefox reports `auto` for a text whose container turns the selection off. */
  static #isSelectable(pressed: Element): boolean {
    const view = pressed.ownerDocument.defaultView;
    for (let node: Element | null = pressed; node !== null; node = node.parentElement) {
      const style = view?.getComputedStyle(node);
      const value = ["user-select", "-webkit-user-select"]
        .map((name) => style?.getPropertyValue(name) ?? "")
        .find((given) => given !== "" && given !== "auto");
      if (value !== undefined) {
        return value !== "none";
      }
    }
    return true;
  }

  /** Whether a finger that moves this way scrolls this element, or this native view. */
  static #gives(node: unknown, direction: SwipeDirection): boolean {
    return DragOwnershipController.#isElement(node)
      ? DragOwnershipController.#hasRoom(node, direction)
      : DragOwnershipController.#call(node, "canScroll", direction) === true;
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
