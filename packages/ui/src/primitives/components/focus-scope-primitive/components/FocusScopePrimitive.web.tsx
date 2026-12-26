import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { isComposingKeyEvent, OverlayStackController, WebStyleNormalizer } from "@voloux/ui/core";

import { FocusScopeDepthContext } from "../context/focus_scope_depth_context.js";
import { FocusScopePrimitiveController } from "../controllers/focus_scope_primitive_controller.js";

import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactElement } from "react";

import type { FocusScopePrimitiveProps } from "../types/focus_scope_primitive_props.js";

export function FocusScopePrimitive(props: FocusScopePrimitiveProps): ReactElement {
  const {
    trapped,
    autoFocus,
    restoreFocus,
    initialFocusRef,
    finalFocusRef,
    isolateBackground,
    style,
    testId,
    onEscapeKeyDown,
    children,
  } = props;
  const depth = useContext(FocusScopeDepthContext);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const restoreFallbacksRef = useRef<readonly HTMLElement[]>([]);
  const escapeIdRef = useRef<symbol | null>(null);
  const trappedIdRef = useRef<symbol | null>(null);
  const overlayStackIdRef = useRef<symbol | null>(null);
  const handledTabRef = useRef<KeyboardEvent | null>(null);

  const hasEscapeHandler = onEscapeKeyDown !== undefined;
  const isTrapped = trapped === true;
  const shouldIsolateBackground = isTrapped && isolateBackground !== false;

  useEffect(() => {
    if (!isTrapped) {
      return undefined;
    }
    const id = OverlayStackController.register({
      parentId: null,
      depth,
      isModal: true,
      outsidePressMode: "consume",
      containsNode: (node: unknown): boolean => {
        const container = containerRef.current;
        if (container === null) {
          return false;
        }
        if (node === container) {
          return true;
        }
        return node instanceof Node && container.contains(node);
      },
    });
    overlayStackIdRef.current = id;
    return (): void => {
      OverlayStackController.unregister(id);
      if (overlayStackIdRef.current === id) {
        overlayStackIdRef.current = null;
      }
    };
  }, [depth, isTrapped]);

  useEffect(() => {
    if (!hasEscapeHandler) {
      return undefined;
    }
    const id = FocusScopePrimitiveController.registerEscape(depth);
    escapeIdRef.current = id;
    return (): void => {
      FocusScopePrimitiveController.unregisterEscape(id);
      if (escapeIdRef.current === id) {
        escapeIdRef.current = null;
      }
    };
  }, [hasEscapeHandler, depth]);

  useEffect(() => {
    if (!isTrapped) {
      return undefined;
    }
    const id = FocusScopePrimitiveController.registerTrapped(depth);
    trappedIdRef.current = id;
    return (): void => {
      FocusScopePrimitiveController.unregisterTrapped(id);
      if (trappedIdRef.current === id) {
        trappedIdRef.current = null;
      }
    };
  }, [isTrapped, depth]);

  useEffect(() => {
    if (!shouldIsolateBackground || containerRef.current === null) {
      return undefined;
    }
    return FocusScopePrimitiveController.applyBackgroundInert(containerRef.current);
  }, [shouldIsolateBackground]);

  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    const active = FocusScopePrimitiveController.resolveReturnFocus(containerRef.current);
    if (active !== null) {
      previousActiveRef.current = active;
      restoreFallbacksRef.current = FocusScopePrimitiveController.captureRestoreFallbacks(active);
    }

    if (autoFocus === true && containerRef.current !== null) {
      const focusedExplicit = FocusScopePrimitiveController.focusUnknownRef(initialFocusRef);
      if (!focusedExplicit) {
        const focusables = FocusScopePrimitiveController.getFocusableElements(containerRef.current);
        const first =
          focusables.find((el) => FocusScopePrimitiveController.isTabbable(el)) ?? focusables[0];
        if (first !== undefined) {
          first.focus();
        } else {
          containerRef.current.focus();
        }
      }
    }

    return (): void => {
      if (restoreFocus !== true) {
        return;
      }
      if (FocusScopePrimitiveController.focusUnknownRef(finalFocusRef)) {
        return;
      }
      const previousActive = previousActiveRef.current;
      if (previousActive?.isConnected === true) {
        previousActive.focus();
        return;
      }
      for (const fallback of restoreFallbacksRef.current) {
        if (fallback.isConnected) {
          fallback.focus();
          return;
        }
      }
    };
  }, [autoFocus, finalFocusRef, initialFocusRef, restoreFocus]);

  // An event whose default is prevented has already closed or cancelled something else.
  const closeOnEscape = useCallback(
    (event: KeyboardEvent): boolean => {
      if (
        onEscapeKeyDown === undefined ||
        event.defaultPrevented ||
        isComposingKeyEvent(event) ||
        !FocusScopePrimitiveController.isTopEscape(escapeIdRef.current) ||
        !FocusScopePrimitiveController.markEscapeHandled(event)
      ) {
        return false;
      }
      OverlayStackController.markEscapeHandled(event);
      event.preventDefault();
      onEscapeKeyDown();
      return true;
    },
    [onEscapeKeyDown],
  );

  const trapTab = useCallback(
    (event: KeyboardEvent): void => {
      const container = containerRef.current;
      handledTabRef.current = event;
      if (
        !isTrapped ||
        container === null ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        !FocusScopePrimitiveController.isTopTrapped(trappedIdRef.current)
      ) {
        return;
      }
      // What is open above the scope, such as a popover, is not in its element.
      const active = FocusScopePrimitiveController.getDeepActiveElement(container);
      const isAbove =
        active !== null &&
        !container.contains(active) &&
        overlayStackIdRef.current !== null &&
        OverlayStackController.isEventInsideOverlayAbove(overlayStackIdRef.current, [active]);
      if (!isAbove) {
        FocusScopePrimitiveController.wrapTab(event, container);
      }
    },
    [isTrapped],
  );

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
          container === null ||
          !FocusScopePrimitiveController.isEventInsideContainer(event, container)
        ) {
          closeOnEscape(event);
        }
        return;
      }

      // The focus is somewhere outside, or nowhere at all.
      if (event.key === "Tab" && handledTabRef.current !== event) {
        trapTab(event);
      }
    };

    document.addEventListener("keydown", handleDocumentKeyDown);
    return (): void => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [closeOnEscape, trapTab, trapped, isTrapped, onEscapeKeyDown]);

  // Handled where React bubbles the event, and not in a listener on the container, which would run
  // before the handlers of what is open or being edited inside of the scope.
  const handleKeyDownInside = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Escape" && closeOnEscape(event.nativeEvent)) {
      event.stopPropagation();
    } else if (event.key === "Tab") {
      trapTab(event.nativeEvent);
    }
  };

  const cssStyle = useMemo<CSSProperties | undefined>(
    () => (style === undefined ? undefined : WebStyleNormalizer.normalize(style)),
    [style],
  );

  return (
    <FocusScopeDepthContext value={depth + 1}>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only reacts to Escape and Tab from the controls inside, the element is no control of its own */}
      <div
        data-testid={testId}
        data-vx-focus-scope={isTrapped ? "trapped" : "free"}
        onKeyDown={handleKeyDownInside}
        ref={containerRef}
        style={cssStyle}
        tabIndex={-1}
      >
        {children}
      </div>
    </FocusScopeDepthContext>
  );
}
