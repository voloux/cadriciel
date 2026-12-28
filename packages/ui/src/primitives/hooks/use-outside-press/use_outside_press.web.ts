import { useContext, useEffect, useLayoutEffect, useRef } from "react";

import { OverlayStackController } from "@voloux/ui/core";
import { VolouxContext } from "@voloux/ui/surface";

import { FocusScopeDepthContext } from "../../components/focus-scope-primitive/context/focus_scope_depth_context.js";
import { OutsidePressController } from "../../controllers/outside_press_controller.js";

import type { RefObject } from "react";

/**
 * Calls `onOutsidePress` when the user presses outside `ref`, or moves keyboard focus out of it
 * with Tab, so an open panel never stays behind and covers the page.
 */
export function useOutsidePress(
  ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  onOutsidePress: () => void,
  enabled = true,
  options?: {
    readonly mode?: "pass-through" | "consume" | undefined;
    readonly isModal?: boolean | undefined;
  },
): void {
  const volouxCtx = useContext(VolouxContext);
  const depth = useContext(FocusScopeDepthContext);
  const effectiveMode =
    options?.mode ?? volouxCtx?.config.interaction.overlayOutsidePressMode ?? "pass-through";
  const isModal = options?.isModal === true;
  // Callers often pass a new function and a new list with every render. Listening anew each time
  // would move the overlay to the top of the stack and forget a check that is still to come.
  const latestRef = useRef({ onOutsidePress, ref });

  useLayoutEffect(() => {
    latestRef.current = { onOutsidePress, ref };
  }, [onOutsidePress, ref]);

  useEffect(() => {
    if (!enabled || typeof document === "undefined") {
      return undefined;
    }

    const overlayId = OverlayStackController.register({
      parentId: null,
      depth,
      isModal,
      outsidePressMode: effectiveMode,
      containsNode: (node: unknown): boolean =>
        OutsidePressController.isPathInsideRefs([node], latestRef.current.ref).inside,
    });

    const handlePointerDown = (event: Event): void => {
      const path = OutsidePressController.getEventPath(event);
      if (path.length === 0) {
        return;
      }
      if (!OutsidePressController.shouldDismissForEvent(event, latestRef.current.ref)) {
        return;
      }
      // Do not dismiss an ancestor overlay when the press lands inside a descendant overlay
      // mounted later in the stack, or when another overlay sits above this one.
      if (OverlayStackController.isEventInsideOverlayOrDescendants(overlayId, path)) {
        return;
      }
      if (!OverlayStackController.isTopmost(overlayId)) {
        return;
      }
      if (!OverlayStackController.markOutsideHandled(event)) {
        return;
      }
      if (effectiveMode === "consume") {
        event.preventDefault();
        event.stopPropagation();
        OutsidePressController.swallowClick(document);
      }
      latestRef.current.onOutsidePress();
    };

    let focusCheck: ReturnType<typeof setTimeout> | undefined;
    const handleKeyDown = (event: KeyboardEvent): void => {
      const path = OutsidePressController.getEventPath(event);
      if (
        event.key !== "Tab" ||
        !OverlayStackController.isEventInsideOverlayOrDescendants(overlayId, path)
      ) {
        return;
      }
      // The browser moves focus after this event has been handled.
      clearTimeout(focusCheck);
      focusCheck = setTimeout(() => {
        const activePath = OutsidePressController.getActiveElementPath(document);
        if (!OverlayStackController.isEventInsideOverlayOrDescendants(overlayId, activePath)) {
          latestRef.current.onOutsidePress();
        }
      }, 0);
    };

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    return (): void => {
      clearTimeout(focusCheck);
      OverlayStackController.unregister(overlayId);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [depth, effectiveMode, enabled, isModal]);
}
