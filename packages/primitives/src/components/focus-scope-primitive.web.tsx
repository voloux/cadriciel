import { useEffect, useRef } from "react";

import type { CSSProperties, ReactElement } from "react";

import type { FocusScopePrimitiveProps } from "../types/focus-scope-primitive-props.js";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const nodes = container.querySelectorAll(FOCUSABLE_SELECTOR);
  const result: HTMLElement[] = [];
  for (const node of nodes) {
    if (node instanceof HTMLElement && node.getAttribute("aria-hidden") !== "true") {
      result.push(node);
    }
  }
  return result;
}

export function FocusScopePrimitive(props: FocusScopePrimitiveProps): ReactElement {
  const { trapped, autoFocus, restoreFocus, style, testId, onEscapeKeyDown, children } = props;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);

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
      const first = focusables[0];
      if (first !== undefined) {
        first.focus();
      } else {
        containerRef.current.focus();
      }
    }

    return () => {
      if (restoreFocus === true && previousActiveRef.current !== null) {
        previousActiveRef.current.focus();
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
        onEscapeKeyDown?.();
        return;
      }

      if (trapped !== true || event.key !== "Tab") {
        return;
      }

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables.at(-1);
      if (first === undefined || last === undefined) {
        return;
      }

      const active = typeof document !== "undefined" ? document.activeElement : null;

      if (event.shiftKey) {
        if (active === first || active === container) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    container.addEventListener("keydown", handleKeyDown);
    return () => {
      container.removeEventListener("keydown", handleKeyDown);
    };
  }, [trapped, onEscapeKeyDown]);

  useEffect(() => {
    if (typeof document === "undefined" || onEscapeKeyDown === undefined || trapped === false) {
      return undefined;
    }

    const handleDocumentKeyDown = (event: Event): void => {
      if (!(event instanceof KeyboardEvent) || event.key !== "Escape") {
        return;
      }

      const container = containerRef.current;
      if (container !== null && event.target instanceof Node && container.contains(event.target)) {
        return;
      }

      onEscapeKeyDown();
    };

    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [trapped, onEscapeKeyDown]);

  const cssStyle: CSSProperties | undefined = style;

  return (
    <div
      data-testid={testId}
      data-vx-focus-scope={trapped === true ? "trapped" : "free"}
      ref={containerRef}
      style={cssStyle}
      tabIndex={-1}
    >
      {children}
    </div>
  );
}
