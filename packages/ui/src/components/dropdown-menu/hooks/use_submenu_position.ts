import { useCallback, useLayoutEffect, useMemo, useState } from "react";

import { useViewport } from "@voloux/ui/primitives";

import { useFloatingPosition } from "../../../hooks/use-floating-position/index.js";
import { DomInteractionController } from "../../../shared/index.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SubmenuPosition } from "../types/submenu_position.js";
import type { SubmenuPositionOptions } from "../types/submenu_position_options.js";

/** Places a submenu beside its menu, level with its item, and inside the window. */
export function useSubmenuPosition(options: SubmenuPositionOptions): SubmenuPosition {
  const { openItemId, itemRef, panelRef, inset } = options;
  const isOpen = openItemId !== null;
  const gap = 2;
  const viewport = useViewport();
  const [itemRect, setItemRect] = useState<BoundingRect | null>(null);
  const [panelRect, setPanelRect] = useState<BoundingRect | null>(null);
  const [submenuRect, setSubmenuRect] = useState<BoundingRect>({ x: 0, y: 0, width: 0, height: 0 });

  useLayoutEffect(() => {
    if (openItemId === null) {
      return undefined;
    }
    const stopItem = DomInteractionController.watchElement(itemRef.current, setItemRect);
    const stopPanel = DomInteractionController.watchElement(panelRef.current, setPanelRect);
    return (): void => {
      stopItem();
      stopPanel();
    };
  }, [itemRef, openItemId, panelRef, viewport.height, viewport.width]);

  const onMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0 || rect.height > 0) {
      setSubmenuRect(rect);
    }
  }, []);

  // As high as the item plus what lies above the first item of the submenu, so that the two line up.
  const anchorRect = useMemo((): BoundingRect | null => {
    if (itemRect === null || panelRect === null) {
      return null;
    }
    return {
      x: panelRect.x,
      y: itemRect.y - inset,
      width: panelRect.width,
      height: itemRect.height + inset * 2,
    };
  }, [inset, itemRect, panelRect]);

  const position = useFloatingPosition({
    open: isOpen,
    anchorRect,
    floatingRect: submenuRect,
    placement: "end-start",
    offset: gap,
  });

  const base: PrimitiveStyle = {
    position: "absolute",
    width: "max-content",
    maxWidth: viewport.width > 0 ? viewport.width - 16 : undefined,
  };
  return {
    style:
      panelRect === null
        ? { ...base, top: 0, insetInlineStart: "100%", marginInlineStart: gap }
        : { ...base, left: position.x - panelRect.x, top: position.y - panelRect.y },
    transformOrigin: position.transformOrigin,
    maxHeight: position.maxHeight,
    needsScroll: position.needsScroll,
    onMeasure,
  };
}
