import { useContext, useEffect } from "react";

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
        OutsidePressController.isPathInsideRefs([node], ref).inside,
    });

    let suppressNextClick = false;
    const handleClickCapture = (event: Event): void => {
      if (!suppressNextClick) {
        return;
      }
      suppressNextClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    const handlePointerDown = (event: Event): void => {
      const path = OutsidePressController.getEventPath(event);
      if (path.length === 0) {
        return;
      }
      if (!OutsidePressController.shouldDismissForEvent(event, ref)) {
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
        suppressNextClick = true;
      }
      onOutsidePress();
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
          onOutsidePress();
        }
      }, 0);
    };

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", handlePointerDown, true);
    if (effectiveMode === "consume") {
      document.addEventListener("click", handleClickCapture, true);
    }
    return (): void => {
      clearTimeout(focusCheck);
      OverlayStackController.unregister(overlayId);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      if (effectiveMode === "consume") {
        document.removeEventListener("click", handleClickCapture, true);
      }
    };
  }, [depth, effectiveMode, enabled, isModal, onOutsidePress, ref]);
}
