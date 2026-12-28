import {
  BrowserNodeGuard,
  InputModalityController,
  InputModalityModel,
  isComposingKeyEvent,
  NestedEventGuard,
  NodeBoundsReader,
} from "@voloux/ui/core";
import {
  DragOwnershipController,
  FocusScopePrimitiveController,
  MeasuredViewController,
} from "@voloux/ui/primitives";

import type { BoundingRect, CartesianPoint } from "@voloux/ui/core";

import type { PressedPointer } from "../types/pressed_pointer.js";
import type { ScrollIntoViewSettings } from "../types/scroll_into_view_settings.js";

export class DomInteractionController {
  static getHostDocument(referenceNode?: unknown): Document | undefined {
    if (
      typeof referenceNode === "object" &&
      referenceNode !== null &&
      "ownerDocument" in referenceNode
    ) {
      const ownerDoc: unknown = Reflect.get(referenceNode, "ownerDocument");
      if (BrowserNodeGuard.isDocument(ownerDoc)) {
        return ownerDoc;
      }
    }
    if ("document" in globalThis && DomInteractionController.#isHostDocument(globalThis.document)) {
      return globalThis.document;
    }
    return undefined;
  }

  static getOwnerDocument(referenceNode?: unknown): Document | undefined {
    return DomInteractionController.getHostDocument(referenceNode);
  }

  /**
   * Returns the full composed event path across open Shadow DOM boundaries, falling back to walking
   * `parentNode` / `host` links when `composedPath()` is unavailable.
   */
  static getEventPath(event: unknown): readonly unknown[] {
    if (typeof event !== "object" || event === null) {
      return [];
    }
    const composedPath: unknown = Reflect.get(event, "composedPath");
    if (typeof composedPath === "function") {
      try {
        const result: unknown = Reflect.apply(composedPath, event, []);
        if (Array.isArray(result) && result.length > 0) {
          return result;
        }
      } catch {
        // Fall through to target walk
      }
    }
    const path: unknown[] = [];
    let current: unknown = Reflect.get(event, "target");
    let hops = 0;
    while (typeof current === "object" && current !== null && hops < 128) {
      path.push(current);
      const parent: unknown =
        Reflect.get(current, "parentNode") ?? Reflect.get(current, "host") ?? null;
      current = parent;
      hops += 1;
    }
    return path;
  }

  /**
   * Whether the focus has moved on when a control reports a blur. When only the window is left, the
   * control stays the active element of the page, and gets the focus back together with the
   * window.
   */
  static hasLostFocus(control: unknown): boolean {
    return (
      control === null ||
      control === undefined ||
      DomInteractionController.getActiveElement(control) !== control
    );
  }

  /**
   * Resolves the deepest active focused element, piercing open ShadowRoot boundaries via
   * `getRootNode().activeElement` and recursive `shadowRoot.activeElement`.
   */
  static getActiveElement(referenceNode?: unknown): Element | null {
    let active: Element | null = null;
    if (
      typeof referenceNode === "object" &&
      referenceNode !== null &&
      "getRootNode" in referenceNode
    ) {
      const getRootNode: unknown = Reflect.get(referenceNode, "getRootNode");
      if (typeof getRootNode === "function") {
        const root: unknown = Reflect.apply(getRootNode, referenceNode, []);
        if (typeof root === "object" && root !== null && "activeElement" in root) {
          const rootActive: unknown = Reflect.get(root, "activeElement");
          if (DomInteractionController.#isElementLike(rootActive)) {
            active = rootActive;
          }
        }
      }
    }
    if (active === null) {
      const hostDoc = DomInteractionController.getHostDocument(referenceNode);
      active = hostDoc?.activeElement ?? null;
    }
    let hops = 0;
    while (active !== null && hops < 32) {
      const shadowRoot: unknown = Reflect.get(active, "shadowRoot");
      if (typeof shadowRoot === "object" && shadowRoot !== null && "activeElement" in shadowRoot) {
        const nested: unknown = Reflect.get(shadowRoot, "activeElement");
        if (DomInteractionController.#isElementLike(nested) && nested !== active) {
          active = nested;
          hops += 1;
          continue;
        }
      }
      break;
    }
    return active;
  }

  /** Moves the focus to an element. With `preventScroll`, browsers do not scroll to it. */
  static focusDomElement(node: unknown, options?: { readonly preventScroll: boolean }): void {
    if (typeof node === "object" && node !== null && "focus" in node) {
      const candidate = node.focus;
      if (typeof candidate === "function") {
        candidate.call(node, options);
      }
    }
  }

  /**
   * For `onMouseDown`: a press on the element leaves the focus where it is, for example in the text
   * field that the element belongs to. Text fields inside of it can still be pressed.
   */
  static keepFocus(event: {
    readonly target?: unknown;
    readonly preventDefault: () => void;
  }): void {
    if (!InputModalityModel.isTextInputLike(event.target)) {
      event.preventDefault();
    }
  }

  /**
   * For `onMouseDown` of a panel whose controls take the focus: a press beside them leaves it where
   * it is. Otherwise the page would get the focus, and with it the keys that the panel needs.
   */
  static keepFocusInside(event: {
    readonly currentTarget?: unknown;
    readonly preventDefault: () => void;
  }): void {
    const { currentTarget: panel } = event;
    const active = DomInteractionController.getActiveElement(panel);
    if (
      BrowserNodeGuard.isElement(panel) &&
      panel !== active &&
      panel.contains(active) &&
      !NestedEventGuard.isFromFocusableControl(event)
    ) {
      event.preventDefault();
    }
  }

  /**
   * For `onKeyDown` around a text field that is no part of the form around the component, such as a
   * search field: Enter does not submit that form. With Control, Meta, or Alt, the key is left to
   * the shortcuts of the app.
   */
  static keepEnter(event: {
    readonly key: string;
    readonly altKey: boolean;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly target?: unknown;
    readonly preventDefault: () => void;
  }): void {
    if (
      event.key === "Enter" &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      InputModalityModel.isTextInputLike(event.target) &&
      !isComposingKeyEvent(event)
    ) {
      event.preventDefault();
    }
  }

  /**
   * Whether an event reached its handler from a control inside of the element, such as a button in
   * a row that can be selected. The control uses the key or press itself then.
   */
  static isFromNestedControl(event: object): boolean {
    return NestedEventGuard.isFromControl(event);
  }

  /** Moves a scroll area back to its top, in browsers and on React Native. */
  static scrollToTop(node: unknown): void {
    DomInteractionController.scrollToOffset(node, 0);
  }

  /** Scrolls an area to a distance in pixels from its top, in browsers and on React Native. */
  static scrollToOffset(node: unknown, offset: number): void {
    if (typeof node === "object" && node !== null && "scrollTo" in node) {
      const { scrollTo } = node;
      if (typeof scrollTo === "function") {
        scrollTo.call(node, { top: offset, y: offset, animated: false });
      }
    }
  }

  /** Scrolls an area sideways to a distance in pixels from the side where its content starts. */
  static scrollToInlineOffset(node: unknown, offset: number, isRtl: boolean): void {
    if (DomInteractionController.isHtmlElement(node)) {
      DomInteractionController.#call(node, "scrollTo", { left: isRtl ? -offset : offset });
    } else if (!isRtl) {
      // React Native always counts from the left, so it would need to know the width as well.
      DomInteractionController.#call(node, "scrollTo", { x: offset, animated: false });
    }
  }

  /** How far an area is scrolled. React Native tells it from version 0.82 on. */
  static readScrollOffset(node: unknown): CartesianPoint {
    return {
      x: DomInteractionController.#readNumber(node, "scrollLeft"),
      y: DomInteractionController.#readNumber(node, "scrollTop"),
    };
  }

  /** How far an area can be scrolled. React Native tells it from version 0.82 on. */
  static readScrollRange(node: unknown): CartesianPoint {
    const read = (key: string): number => DomInteractionController.#readNumber(node, key);
    return {
      x: Math.max(0, read("scrollWidth") - read("clientWidth")),
      y: Math.max(0, read("scrollHeight") - read("clientHeight")),
    };
  }

  /** Scrolls an area at once, to an offset as `readScrollOffset` returns it. */
  static scrollToPoint(node: unknown, { x, y }: CartesianPoint): void {
    DomInteractionController.#call(
      node,
      "scrollTo",
      DomInteractionController.isHtmlElement(node)
        ? { left: x, top: y, behavior: "instant" }
        : { x, y, animated: false },
    );
  }

  /** Selects the whole text of a text field. */
  static selectText(node: unknown): void {
    if (DomInteractionController.isHtmlElement(node)) {
      const select: unknown = Reflect.get(node, "select");
      if (typeof select === "function") {
        Reflect.apply(select, node, []);
      }
    }
  }

  /**
   * Finds an element in the document or shadow root that `referenceNode` belongs to, and views of
   * React Native from version 0.82 on.
   */
  static findElementById(id: string, referenceNode: unknown): object | null {
    const root = DomInteractionController.#call(referenceNode, "getRootNode");
    const found = DomInteractionController.#call(root, "getElementById", id);
    return typeof found === "object" ? found : null;
  }

  /**
   * Scrolls as little as needed to show the whole element, or to the middle with `isCentered`.
   * React Native does so from version 0.82 on.
   */
  static scrollIntoView(node: unknown, options: ScrollIntoViewSettings = {}): void {
    const { isCentered = false, isSmooth = false } = options;
    if (typeof node !== "object" || node === null) {
      return;
    }
    if ("scrollIntoView" in node) {
      DomInteractionController.#call(node, "scrollIntoView", {
        block: isCentered ? "center" : "nearest",
        ...(isSmooth ? { behavior: "smooth" } : {}),
      });
      return;
    }
    let area: unknown = Reflect.get(node, "parentElement");
    while (typeof area === "object" && area !== null && !("scrollTo" in area)) {
      area = Reflect.get(area, "parentElement");
    }
    const bounds = NodeBoundsReader.read(node);
    const view = NodeBoundsReader.read(area);
    if (typeof area !== "object" || area === null || bounds === null || view === null) {
      return;
    }
    const down = Math.min(bounds.top - view.top, Math.max(0, bounds.bottom - view.bottom));
    const across = Math.min(bounds.left - view.left, Math.max(0, bounds.right - view.right));
    if (down === 0 && across === 0) {
      return;
    }
    const toMiddle = (bounds.top + bounds.bottom - view.top - view.bottom) / 2;
    const { x, y } = DomInteractionController.readScrollOffset(area);
    DomInteractionController.scrollToPoint(area, {
      x: Math.max(0, x + across),
      y: Math.max(0, y + (isCentered && down !== 0 ? toMiddle : down)),
    });
  }

  static #readNumber(node: unknown, key: string): number {
    const value: unknown =
      typeof node === "object" && node !== null ? Reflect.get(node, key) : undefined;
    return typeof value === "number" ? value : 0;
  }

  static #call(node: unknown, name: string, argument?: unknown): unknown {
    const method: unknown =
      typeof node === "object" && node !== null ? Reflect.get(node, name) : undefined;
    return typeof method === "function" ? Reflect.apply(method, node, [argument]) : undefined;
  }

  /**
   * Reports the place of an element in the window. Browsers report it at once, React Native a
   * moment later. Elements without a size are hidden or not laid out yet: `onHidden` hears of
   * them.
   */
  static measureElement(
    node: unknown,
    onMeasure: (rect: BoundingRect) => void,
    onHidden?: () => void,
  ): void {
    if (BrowserNodeGuard.isElement(node)) {
      const rect = MeasuredViewController.readRect(node);
      DomInteractionController.#reportRect(rect, onMeasure, onHidden);
    } else if (MeasuredViewController.isWindowMeasurable(node)) {
      node.measureInWindow((x, y, width, height) => {
        DomInteractionController.#reportRect({ x, y, width, height }, onMeasure, onHidden);
      });
    } else {
      onHidden?.();
    }
  }

  /**
   * Reports the place of an element in the window as `measureElement` does, and in browsers again
   * whenever it moves. Returns a function that stops the reports.
   */
  static watchElement(node: unknown, onMeasure: (rect: BoundingRect) => void): () => void {
    if (!BrowserNodeGuard.isElement(node)) {
      DomInteractionController.measureElement(node, onMeasure);
      return (): void => undefined;
    }
    let last: BoundingRect | null = null;
    return MeasuredViewController.watch(node, (rect) => {
      const hasMoved =
        last?.x !== rect.x ||
        last.y !== rect.y ||
        last.width !== rect.width ||
        last.height !== rect.height;
      if (hasMoved) {
        last = rect;
        DomInteractionController.#reportRect(rect, onMeasure);
      }
    });
  }

  /** `false` for React Native nodes, which look like elements but cannot be searched or observed. */
  static isHtmlElement(value: unknown): value is HTMLElement {
    return BrowserNodeGuard.isHtmlElement(value);
  }

  static isConnectedElement(node: unknown): boolean {
    if (typeof node !== "object" || node === null) {
      return false;
    }
    if ("isConnected" in node) {
      return Reflect.get(node, "isConnected") === true;
    }
    return true;
  }

  /**
   * Where focus returns once an overlay closes: the control that has it now, or the first one in
   * `triggerNode` when nothing has it. Safari does not focus a button that is clicked.
   */
  static resolveReturnFocus(triggerNode: unknown): unknown {
    const active = DomInteractionController.getActiveElement(triggerNode);
    if (active !== null && active !== active.ownerDocument.body) {
      return active;
    }
    return DomInteractionController.isHtmlElement(triggerNode)
      ? (FocusScopePrimitiveController.getFocusableElements(triggerNode)[0] ?? null)
      : null;
  }

  /**
   * Restores focus deterministically along a priority chain: explicit fallback ref -> primary
   * trigger -> captured surviving-sibling/container fallbacks, preventing focus from dropping to
   * `document.body` when the original trigger unmounts.
   */
  static restoreFocus(
    primary: unknown,
    fallbackRef?: { readonly current: unknown } | null,
    fallbackChain?: readonly unknown[],
  ): boolean {
    const candidates: unknown[] = [];
    if (fallbackRef?.current !== undefined && fallbackRef.current !== null) {
      candidates.push(fallbackRef.current);
    }
    if (primary !== undefined && primary !== null) {
      candidates.push(primary);
    }
    if (fallbackChain !== undefined) {
      candidates.push(...fallbackChain);
    }
    for (const candidate of candidates) {
      if (DomInteractionController.isConnectedElement(candidate)) {
        DomInteractionController.focusDomElement(candidate);
        return true;
      }
    }
    return false;
  }

  static recordTouchEnd(nowMs: number = Date.now()): void {
    InputModalityController.recordTouchEnd(nowMs);
  }

  static isSyntheticMouseEvent(event: unknown, delayMs = 500, nowMs: number = Date.now()): boolean {
    if (delayMs <= 0 || !InputModalityController.isSyntheticMouseEvent(delayMs, nowMs)) {
      return false;
    }
    if (typeof event === "object" && event !== null && "pointerType" in event) {
      return Reflect.get(event, "pointerType") === "mouse";
    }
    return true;
  }

  static resetTouchTimestampForTests(): void {
    InputModalityController.resetTouchTimestampForTests();
  }

  static safeSetPointerCapture(target: unknown, pointerId: number | undefined): void {
    if (pointerId === undefined || !DomInteractionController.#hasSetPointerCapture(target)) {
      return;
    }
    try {
      target.setPointerCapture?.(pointerId);
      DragOwnershipController.recordCapture(target, pointerId);
    } catch {
      // Ignore DOMException on synthetic or already-released pointers
    }
  }

  static safeReleasePointerCapture(target: unknown, pointerId: number | undefined): void {
    if (pointerId === undefined || !DomInteractionController.#hasReleasePointerCapture(target)) {
      return;
    }
    try {
      if (typeof target.hasPointerCapture === "function" && !target.hasPointerCapture(pointerId)) {
        return;
      }
      target.releasePointerCapture?.(pointerId);
    } catch {
      // Ignore NotFoundError when capture was already implicitly released
    }
  }

  /**
   * Reports the release (`pointerup` / `pointercancel`) of a pointer that is tracked without
   * pointer capture, wherever on the page it happens: the given pointer, or any when `undefined`.
   * `onRelease` runs one task later so the tracking element's own handler sees the event first when
   * the event reaches it. Returns a disposer that stops watching; the watch also ends by itself
   * once `onRelease` ran.
   */
  static watchPointerRelease(
    pointerId: number | undefined,
    onRelease: () => void,
    referenceNode?: unknown,
  ): () => void {
    const hostDocument = DomInteractionController.getHostDocument(referenceNode);
    if (hostDocument === undefined) {
      return (): void => undefined;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;

    const handleRelease = (event: PointerEvent): void => {
      if (timer !== null || (pointerId !== undefined && event.pointerId !== pointerId)) {
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        hostDocument.removeEventListener("pointerup", handleRelease, true);
        hostDocument.removeEventListener("pointercancel", handleRelease, true);
        onRelease();
      }, 0);
    };

    hostDocument.addEventListener("pointerup", handleRelease, true);
    hostDocument.addEventListener("pointercancel", handleRelease, true);

    return (): void => {
      hostDocument.removeEventListener("pointerup", handleRelease, true);
      hostDocument.removeEventListener("pointercancel", handleRelease, true);
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    };
  }

  /**
   * Calls `onDrag` once when a pressed pointer moves away from where it was pressed, wherever on
   * the page that happens. A few pixels do not count, because a hand is never quite still. Returns
   * a function that stops watching.
   */
  static watchPointerDrag(
    pointer: PressedPointer,
    onDrag: () => void,
    referenceNode?: unknown,
  ): () => void {
    const hostDocument = DomInteractionController.getHostDocument(referenceNode);
    const { pointerId, clientX, clientY } = pointer;
    if (hostDocument === undefined || clientX === undefined || clientY === undefined) {
      return (): void => undefined;
    }
    const tolerancePx = 4;
    const handleMove = (event: PointerEvent): void => {
      if (pointerId !== undefined && event.pointerId !== pointerId) {
        return;
      }
      if (Math.hypot(event.clientX - clientX, event.clientY - clientY) > tolerancePx) {
        hostDocument.removeEventListener("pointermove", handleMove, true);
        onDrag();
      }
    };
    hostDocument.addEventListener("pointermove", handleMove, { capture: true, passive: true });
    return (): void => {
      hostDocument.removeEventListener("pointermove", handleMove, true);
    };
  }

  static #reportRect(
    rect: BoundingRect,
    onMeasure: (rect: BoundingRect) => void,
    onHidden?: () => void,
  ): void {
    if (rect.width > 0 || rect.height > 0) {
      onMeasure(rect);
    } else {
      onHidden?.();
    }
  }

  static #isHostDocument(value: Document | null | undefined): value is Document {
    return value !== undefined && value !== null;
  }

  static #isElementLike(value: unknown): value is Element {
    return (
      typeof value === "object" &&
      value !== null &&
      "nodeType" in value &&
      Reflect.get(value, "nodeType") === 1
    );
  }

  static #hasSetPointerCapture(
    value: unknown,
  ): value is { readonly setPointerCapture?: ((pointerId: number) => void) | undefined } {
    return (
      typeof value === "object" &&
      value !== null &&
      "setPointerCapture" in value &&
      typeof value.setPointerCapture === "function"
    );
  }

  static #hasReleasePointerCapture(
    value: unknown,
  ): value is {
    readonly hasPointerCapture?: ((pointerId: number) => boolean) | undefined;
    readonly releasePointerCapture?: ((pointerId: number) => void) | undefined;
  } {
    return (
      typeof value === "object" &&
      value !== null &&
      "releasePointerCapture" in value &&
      typeof value.releasePointerCapture === "function"
    );
  }

  getHostDocument(referenceNode?: unknown): Document | undefined {
    return DomInteractionController.getHostDocument(referenceNode);
  }

  focusDomElement(node: unknown): void {
    DomInteractionController.focusDomElement(node);
  }

  safeSetPointerCapture(target: unknown, pointerId: number | undefined): void {
    DomInteractionController.safeSetPointerCapture(target, pointerId);
  }

  safeReleasePointerCapture(target: unknown, pointerId: number | undefined): void {
    DomInteractionController.safeReleasePointerCapture(target, pointerId);
  }

  watchPointerRelease(
    pointerId: number | undefined,
    onRelease: () => void,
    referenceNode?: unknown,
  ): () => void {
    return DomInteractionController.watchPointerRelease(pointerId, onRelease, referenceNode);
  }
}
