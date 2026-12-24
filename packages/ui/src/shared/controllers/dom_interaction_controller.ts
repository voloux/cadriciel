import { InputModalityController } from "@voloux/ui/core";
import { FocusScopePrimitiveController } from "@voloux/ui/primitives";

export class DomInteractionController {
  static getHostDocument(referenceNode?: unknown): Document | undefined {
    if (
      typeof referenceNode === "object" &&
      referenceNode !== null &&
      "ownerDocument" in referenceNode
    ) {
      const ownerDoc: unknown = Reflect.get(referenceNode, "ownerDocument");
      if (DomInteractionController.#isDocumentLike(ownerDoc)) {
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

  static focusDomElement(node: unknown): void {
    if (typeof node === "object" && node !== null && "focus" in node) {
      const candidate = node.focus;
      if (typeof candidate === "function") {
        candidate.call(node);
      }
    }
  }

  /** `false` for React Native nodes, which look like elements but cannot be searched or observed. */
  static isHtmlElement(value: unknown): value is HTMLElement {
    const htmlElementCtor: unknown = Reflect.get(globalThis, "HTMLElement");
    return typeof htmlElementCtor === "function" && value instanceof htmlElementCtor;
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
   * pointer capture, wherever on the page it happens. `onRelease` runs one task later so the
   * tracking element's own handler sees the event first when the event reaches it. Returns a
   * disposer that stops watching; the watch also ends by itself once `onRelease` ran.
   */
  static watchPointerRelease(
    pointerId: number,
    onRelease: () => void,
    referenceNode?: unknown,
  ): () => void {
    const hostDocument = DomInteractionController.getHostDocument(referenceNode);
    if (hostDocument === undefined) {
      return (): void => undefined;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;

    const handleRelease = (event: PointerEvent): void => {
      if (event.pointerId !== pointerId || timer !== null) {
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

  static #isHostDocument(value: Document | null | undefined): value is Document {
    return value !== undefined && value !== null;
  }

  static #isDocumentLike(value: unknown): value is Document {
    return (
      typeof value === "object" &&
      value !== null &&
      "addEventListener" in value &&
      "removeEventListener" in value &&
      "nodeType" in value &&
      Reflect.get(value, "nodeType") === 9
    );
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
    pointerId: number,
    onRelease: () => void,
    referenceNode?: unknown,
  ): () => void {
    return DomInteractionController.watchPointerRelease(pointerId, onRelease, referenceNode);
  }
}
