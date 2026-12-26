import { BaseController, BrowserNodeGuard, InputModalityController } from "@voloux/ui/core";

import { FocusScopePrimitiveModel } from "../models/focus_scope_primitive_model.js";

import type { FocusScopePrimitiveState } from "../types/focus_scope_primitive_state.js";

export class FocusScopePrimitiveController extends BaseController<
  FocusScopePrimitiveState,
  FocusScopePrimitiveModel
> {
  static readonly FOCUSABLE_SELECTOR = FocusScopePrimitiveModel.FOCUSABLE_SELECTOR;
  static readonly #inertRefCounts = new WeakMap<
    HTMLElement,
    { count: number; prevInert: boolean; prevAriaHidden: string | null }
  >();

  constructor(initial?: Partial<FocusScopePrimitiveState>) {
    super(new FocusScopePrimitiveModel(initial));
  }

  static registerEscape(depth: number): symbol {
    return FocusScopePrimitiveModel.registerEscape(depth);
  }

  static unregisterEscape(id: symbol): void {
    FocusScopePrimitiveModel.unregisterEscape(id);
  }

  static isTopEscape(id: symbol | null): boolean {
    return FocusScopePrimitiveModel.isTopEscape(id);
  }

  static registerTrapped(depth: number): symbol {
    return FocusScopePrimitiveModel.registerTrapped(depth);
  }

  static unregisterTrapped(id: symbol): void {
    FocusScopePrimitiveModel.unregisterTrapped(id);
  }

  static isTopTrapped(id: symbol | null): boolean {
    return FocusScopePrimitiveModel.isTopTrapped(id);
  }

  static markEscapeHandled(event: object): boolean {
    return FocusScopePrimitiveModel.markEscapeHandled(event);
  }

  static isTabbable(node: HTMLElement): boolean {
    return FocusScopePrimitiveModel.isTabbableAttribute(node.getAttribute("tabindex"));
  }

  static isElementHiddenOrInert(node: HTMLElement, container: HTMLElement): boolean {
    let current: HTMLElement | null = node;
    while (current !== null && current !== container) {
      if (
        current.hasAttribute("hidden") ||
        current.hasAttribute("inert") ||
        current.getAttribute("aria-hidden") === "true" ||
        current.style.display === "none" ||
        current.style.visibility === "hidden"
      ) {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  }

  static getFocusableElements(container: HTMLElement): HTMLElement[] {
    const nodes = container.querySelectorAll<HTMLElement>(
      FocusScopePrimitiveController.FOCUSABLE_SELECTOR,
    );
    const result: HTMLElement[] = [];
    for (const node of nodes) {
      if (
        BrowserNodeGuard.isHtmlElement(node) &&
        !FocusScopePrimitiveController.isElementHiddenOrInert(node, container)
      ) {
        result.push(node);
      }
    }
    return result;
  }

  /**
   * Handles Tab in a scope that the focus must not leave: it goes on at the other end when no tab
   * stop is left in its direction, and comes back when it is somewhere else.
   */
  static wrapTab(event: KeyboardEvent, container: HTMLElement): void {
    const focusables = FocusScopePrimitiveController.getFocusableElements(container);
    const tabStops = focusables.filter((node) => FocusScopePrimitiveController.isTabbable(node));
    const next = event.shiftKey ? tabStops.at(-1) : tabStops[0];
    const active = FocusScopePrimitiveController.getDeepActiveElement(container);
    if (next !== undefined && active !== null && container.contains(active)) {
      const index = focusables.indexOf(active);
      // The first and last elements that take the focus are not always tab stops.
      const ahead = event.shiftKey ? focusables.slice(0, index) : focusables.slice(index + 1);
      const isAtEnd = index !== -1 && !ahead.some((node) => tabStops.includes(node));
      if (!isAtEnd && !(event.shiftKey && active === container)) {
        return;
      }
    }
    event.preventDefault();
    (next ?? container).focus();
  }

  static #getGlobalDocument(): Document | undefined {
    const rawDoc: unknown = Reflect.get(globalThis, "document");
    return BrowserNodeGuard.isDocument(rawDoc) ? rawDoc : undefined;
  }

  static getDeepActiveElement(referenceNode?: HTMLElement | null): HTMLElement | null {
    const doc = referenceNode?.ownerDocument ?? FocusScopePrimitiveController.#getGlobalDocument();
    let root: unknown = doc;
    if (referenceNode !== null && referenceNode !== undefined) {
      const getRootNodeFn: unknown = Reflect.get(referenceNode, "getRootNode");
      if (typeof getRootNodeFn === "function") {
        root = Reflect.apply(getRootNodeFn, referenceNode, []);
      }
    }
    let active: unknown =
      typeof root === "object" && root !== null ? Reflect.get(root, "activeElement") : null;
    if ((active === null || active === undefined) && doc !== undefined) {
      active = doc.activeElement;
    }
    while (typeof active === "object" && active !== null) {
      const shadowRoot: unknown = Reflect.get(active, "shadowRoot");
      if (typeof shadowRoot === "object" && shadowRoot !== null) {
        const innerActive: unknown = Reflect.get(shadowRoot, "activeElement");
        if (innerActive !== null && innerActive !== undefined && innerActive !== active) {
          active = innerActive;
          continue;
        }
      }
      break;
    }
    if (BrowserNodeGuard.isHtmlElement(active)) {
      return active;
    }
    return null;
  }

  /**
   * What gets the focus back from a scope: the element that has it now, or else the control that
   * was pressed last. Safari does not focus a button that is clicked.
   */
  static resolveReturnFocus(container: HTMLElement | null): HTMLElement | null {
    const active = FocusScopePrimitiveController.getDeepActiveElement(container);
    if (active !== null && active !== active.ownerDocument.body) {
      return active;
    }
    const pressed = InputModalityController.getLastPressed();
    return BrowserNodeGuard.isElement(pressed)
      ? pressed.closest<HTMLElement>(FocusScopePrimitiveController.FOCUSABLE_SELECTOR)
      : null;
  }

  static getEventPath(event: Event): readonly unknown[] {
    const composedPathFn: unknown = Reflect.get(event, "composedPath");
    if (typeof composedPathFn === "function") {
      const path: unknown = Reflect.apply(composedPathFn, event, []);
      if (Array.isArray(path) && path.length > 0) {
        return path;
      }
    }
    return event.target !== null ? [event.target] : [];
  }

  static isEventInsideContainer(event: Event, container: HTMLElement): boolean {
    const path = FocusScopePrimitiveController.getEventPath(event);
    for (const node of path) {
      if (node === container) {
        return true;
      }
      if (BrowserNodeGuard.isNode(node) && container.contains(node)) {
        return true;
      }
    }
    return false;
  }

  static captureRestoreFallbacks(previousActive: HTMLElement | null): readonly HTMLElement[] {
    if (previousActive === null) {
      return [];
    }
    const fallbacks: HTMLElement[] = [];
    const parent = previousActive.parentElement;
    if (parent !== null) {
      const siblingFocusables = FocusScopePrimitiveController.getFocusableElements(parent).filter(
        (el) => el !== previousActive,
      );
      const nextSibling = previousActive.nextElementSibling;
      const prevSibling = previousActive.previousElementSibling;
      if (BrowserNodeGuard.isHtmlElement(nextSibling) && siblingFocusables.includes(nextSibling)) {
        fallbacks.push(nextSibling);
      }
      if (BrowserNodeGuard.isHtmlElement(prevSibling) && siblingFocusables.includes(prevSibling)) {
        fallbacks.push(prevSibling);
      }
      for (const el of siblingFocusables) {
        if (!fallbacks.includes(el)) {
          fallbacks.push(el);
        }
      }
      if (parent.tabIndex >= 0) {
        fallbacks.push(parent);
      }
      if (parent.parentElement !== null && parent.parentElement !== parent.ownerDocument.body) {
        const ancestorFocusables = FocusScopePrimitiveController.getFocusableElements(
          parent.parentElement,
        );
        const firstAncestor = ancestorFocusables.find(
          (el) => el !== previousActive && !fallbacks.includes(el),
        );
        if (firstAncestor !== undefined) {
          fallbacks.push(firstAncestor);
        }
      }
    }
    return fallbacks;
  }

  static focusUnknownRef(refObj: { readonly current: unknown } | undefined): boolean {
    const node = refObj?.current;
    if (typeof node !== "object" || node === null) {
      return false;
    }
    if ("isConnected" in node && Reflect.get(node, "isConnected") === false) {
      return false;
    }
    const focusFn: unknown = Reflect.get(node, "focus");
    if (typeof focusFn === "function") {
      Reflect.apply(focusFn, node, []);
      return true;
    }
    return false;
  }

  static applyBackgroundInert(container: HTMLElement): () => void {
    const doc = container.ownerDocument;
    const body = doc.body;
    if (!body.contains(container)) {
      return (): void => undefined;
    }

    // Find the direct child of `document.body` that contains `container` so we never mark the
    // overlay or its portal ancestor inert.
    let topAncestor: HTMLElement | null = container;
    while (topAncestor !== null && topAncestor.parentElement !== body) {
      topAncestor = topAncestor.parentElement;
    }
    if (topAncestor === null) {
      return (): void => undefined;
    }

    const marked: HTMLElement[] = [];
    for (const child of body.children) {
      if (!BrowserNodeGuard.isHtmlElement(child) || child === topAncestor) {
        continue;
      }
      // Keep the shared live announcer and active portaled overlays accessible to AT.
      if (child.dataset.vxLiveAnnouncer === "true" || child.dataset.vxPortal === "true") {
        continue;
      }
      const existing = FocusScopePrimitiveController.#inertRefCounts.get(child);
      if (existing !== undefined) {
        existing.count += 1;
      } else {
        const prevInert = child.hasAttribute("inert");
        const prevAriaHidden = child.getAttribute("aria-hidden");
        FocusScopePrimitiveController.#inertRefCounts.set(child, {
          count: 1,
          prevInert,
          prevAriaHidden,
        });
        if (!prevInert) {
          child.setAttribute("inert", "");
        }
        if (prevAriaHidden === null) {
          child.setAttribute("aria-hidden", "true");
        }
      }
      marked.push(child);
    }

    let restored = false;
    return (): void => {
      if (restored) {
        return;
      }
      restored = true;
      for (const child of marked) {
        const entry = FocusScopePrimitiveController.#inertRefCounts.get(child);
        if (entry === undefined) {
          continue;
        }
        entry.count -= 1;
        if (entry.count <= 0) {
          FocusScopePrimitiveController.#inertRefCounts.delete(child);
          if (!entry.prevInert) {
            child.removeAttribute("inert");
          }
          if (entry.prevAriaHidden === null) {
            child.removeAttribute("aria-hidden");
          } else {
            child.setAttribute("aria-hidden", entry.prevAriaHidden);
          }
        }
      }
    };
  }

  setWindowFocused(windowFocused: boolean): void {
    this.model.setWindowFocused(windowFocused);
  }

  syncScope(depth: number, trapped: boolean): void {
    this.model.syncScope(depth, trapped);
  }
}
