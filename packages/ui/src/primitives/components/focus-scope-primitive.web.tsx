import { createContext, useContext, useEffect, useRef } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { FocusScopePrimitiveProps } from "../types/focus-scope-primitive-props.js";

interface OverlayStackEntry {
  readonly id: symbol;
  readonly depth: number;
  readonly order: number;
}

const FocusScopeDepthContext = createContext<number>(0);

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "audio[controls]",
  "video[controls]",
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

const activeEscapeStack: OverlayStackEntry[] = [];
const activeTrappedStack: OverlayStackEntry[] = [];
const handledEscapeEvents = new WeakSet<Event>();
let nextOverlayOrder = 0;

function isTopOfOverlayStack(stack: readonly OverlayStackEntry[], id: symbol | null): boolean {
  if (id === null || stack.length === 0) {
    return false;
  }
  let top = stack[0];
  if (top === undefined) {
    return false;
  }
  for (let i = 1; i < stack.length; i += 1) {
    const entry = stack[i];
    if (
      entry !== undefined &&
      (entry.depth > top.depth || (entry.depth === top.depth && entry.order > top.order))
    ) {
      top = entry;
    }
  }
  return top.id === id;
}

function removeFromOverlayStack(stack: OverlayStackEntry[], id: symbol): void {
  const idx = stack.findIndex((entry) => entry.id === id);
  if (idx !== -1) {
    stack.splice(idx, 1);
  }
}

function isElementHiddenOrInert(node: HTMLElement, container: HTMLElement): boolean {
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

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = container.querySelectorAll(FOCUSABLE_SELECTOR);
  const result: HTMLElement[] = [];
  for (const node of nodes) {
    if (node instanceof HTMLElement && !isElementHiddenOrInert(node, container)) {
      result.push(node);
    }
  }
  return result;
}

// Focusable is not tabbable: roving-tabindex items (`<button tabindex="-1">`) take focus but are
// skipped by Tab, so the trap's edges must be computed from the tabbable subset only.
function isTabbable(node: HTMLElement): boolean {
  const attribute = node.getAttribute("tabindex");
  if (attribute === null) {
    return true;
  }
  const parsed = Number.parseInt(attribute, 10);
  return Number.isNaN(parsed) || parsed >= 0;
}

export function FocusScopePrimitive(props: FocusScopePrimitiveProps): ReactElement {
  const { trapped, autoFocus, restoreFocus, style, testId, onEscapeKeyDown, children } = props;
  const depth = useContext(FocusScopeDepthContext);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const escapeIdRef = useRef<symbol | null>(null);
  const trappedIdRef = useRef<symbol | null>(null);

  const hasEscapeHandler = onEscapeKeyDown !== undefined;
  const isTrapped = trapped === true;

  useEffect(() => {
    if (!hasEscapeHandler) {
      return undefined;
    }
    const id = Symbol("vx-focus-scope-escape");
    nextOverlayOrder += 1;
    escapeIdRef.current = id;
    activeEscapeStack.push({ id, depth, order: nextOverlayOrder });
    return () => {
      removeFromOverlayStack(activeEscapeStack, id);
      if (escapeIdRef.current === id) {
        escapeIdRef.current = null;
      }
    };
  }, [hasEscapeHandler, depth]);

  useEffect(() => {
    if (!isTrapped) {
      return undefined;
    }
    const id = Symbol("vx-focus-scope-trapped");
    nextOverlayOrder += 1;
    trappedIdRef.current = id;
    activeTrappedStack.push({ id, depth, order: nextOverlayOrder });
    return () => {
      removeFromOverlayStack(activeTrappedStack, id);
      if (trappedIdRef.current === id) {
        trappedIdRef.current = null;
      }
    };
  }, [isTrapped, depth]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    const active = document.activeElement;
    if (active instanceof HTMLElement) {
      previousActiveRef.current = active;
    }

    if (autoFocus === true && containerRef.current !== null) {
      const focusables = getFocusableElements(containerRef.current);
      const first = focusables.find(isTabbable) ?? focusables[0];
      if (first !== undefined) {
        first.focus();
      } else {
        containerRef.current.focus();
      }
    }

    return () => {
      const previousActive = previousActiveRef.current;
      if (restoreFocus === true && previousActive?.isConnected === true) {
        previousActive.focus();
      }
    };
  }, [autoFocus, restoreFocus]);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return undefined;
    }

    const handleKeyDown = (event: Event): void => {
      if (!(event instanceof KeyboardEvent)) {
        return;
      }

      if (event.key === "Escape") {
        if (
          onEscapeKeyDown !== undefined &&
          !handledEscapeEvents.has(event) &&
          isTopOfOverlayStack(activeEscapeStack, escapeIdRef.current)
        ) {
          handledEscapeEvents.add(event);
          event.stopPropagation();
          onEscapeKeyDown();
        }
        return;
      }

      if (!isTrapped || event.key !== "Tab") {
        return;
      }

      if (!isTopOfOverlayStack(activeTrappedStack, trappedIdRef.current)) {
        return;
      }

      const focusables = getFocusableElements(container);
      const tabbables = focusables.filter(isTabbable);
      const first = tabbables[0];
      const last = tabbables.at(-1);
      if (first === undefined || last === undefined) {
        event.preventDefault();
        container.focus();
        return;
      }

      const active = typeof document !== "undefined" ? document.activeElement : null;

      if (active === null || !container.contains(active)) {
        event.preventDefault();
        if (event.shiftKey) {
          last.focus();
        } else {
          first.focus();
        }
        return;
      }

      // Wrap whenever no tab stop remains in the travel direction. Comparing against the first /
      // last *focusable* element missed scopes that begin or end with tabindex="-1" items, and
      // the browser then moved focus out of the trap.
      const activeIndex = active instanceof HTMLElement ? focusables.indexOf(active) : -1;

      if (event.shiftKey) {
        const hasEarlierStop = activeIndex > 0 && focusables.slice(0, activeIndex).some(isTabbable);
        if (active === container || (activeIndex !== -1 && !hasEarlierStop)) {
          event.preventDefault();
          last.focus();
        }
      } else if (activeIndex !== -1 && !focusables.slice(activeIndex + 1).some(isTabbable)) {
        event.preventDefault();
        first.focus();
      }
    };

    container.addEventListener("keydown", handleKeyDown);
    return () => {
      container.removeEventListener("keydown", handleKeyDown);
    };
  }, [isTrapped, onEscapeKeyDown]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    const shouldListenEscape = onEscapeKeyDown !== undefined && trapped !== false;
    if (!shouldListenEscape && !isTrapped) {
      return undefined;
    }

    const handleDocumentKeyDown = (event: Event): void => {
      if (!(event instanceof KeyboardEvent)) {
        return;
      }

      const container = containerRef.current;

      if (event.key === "Escape" && shouldListenEscape) {
        if (
          container !== null &&
          event.target instanceof Node &&
          container.contains(event.target)
        ) {
          return;
        }
        if (
          !handledEscapeEvents.has(event) &&
          isTopOfOverlayStack(activeEscapeStack, escapeIdRef.current)
        ) {
          handledEscapeEvents.add(event);
          onEscapeKeyDown();
        }
        return;
      }

      if (event.key === "Tab" && isTrapped && container !== null) {
        if (!isTopOfOverlayStack(activeTrappedStack, trappedIdRef.current)) {
          return;
        }
        const active = document.activeElement;
        if (active !== null && container.contains(active)) {
          return;
        }
        event.preventDefault();
        const tabbables = getFocusableElements(container).filter(isTabbable);
        if (tabbables.length === 0) {
          container.focus();
          return;
        }
        const target = event.shiftKey ? tabbables.at(-1) : tabbables[0];
        target?.focus();
      }
    };

    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [trapped, isTrapped, onEscapeKeyDown]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <FocusScopeDepthContext value={depth + 1}>
      <div
        data-testid={testId}
        data-vx-focus-scope={isTrapped ? "trapped" : "free"}
        ref={containerRef}
        style={cssStyle}
        tabIndex={-1}
      >
        {children}
      </div>
    </FocusScopeDepthContext>
  );
}
