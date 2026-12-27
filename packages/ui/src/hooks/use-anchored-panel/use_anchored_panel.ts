import { useCallback, useLayoutEffect, useMemo, useState } from "react";

import { useViewport } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { DomInteractionController } from "../../shared/controllers/dom_interaction_controller.js";
import { useFloatingPosition } from "../use-floating-position/index.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AnchoredPanelOptions } from "../../shared/types/anchored_panel_options.js";
import type { AnchoredPanelPosition } from "../../shared/types/anchored_panel_position.js";

/**
 * Places a panel next to its anchor: on the side with enough room, no taller than that room, and
 * inside the window. Render the panel in `AnchoredPanel`, so that no container cuts it off.
 */
export function useAnchoredPanel(options: AnchoredPanelOptions): AnchoredPanelPosition {
  // Used until a panel without a height limit is measured.
  const expectedHeight = 320;
  // Height of the home indicator, which a sheet keeps clear of.
  const safeAreaHeight = 34;
  const { anchorRef, open, inert = false, sheet = false, direction, offset, zIndex } = options;
  const { side = "bottom", align = "stretch", maxHeight = Number.POSITIVE_INFINITY } = options;
  const { layout } = useVolouxConfig();
  const tokens = useVolouxTokens();
  const viewport = useViewport();
  const [anchorRect, setAnchorRect] = useState<BoundingRect | null>(null);
  const [panelRect, setPanelRect] = useState<BoundingRect | null>(null);
  if (!open && panelRect !== null) {
    setPanelRect(null);
  }

  useLayoutEffect(
    () =>
      open ? DomInteractionController.watchElement(anchorRef.current, setAnchorRect) : undefined,
    [anchorRef, open, viewport.height, viewport.width],
  );

  // The tallest state counts, so that a list that gets shorter while the user types a filter does
  // not jump to the other side.
  const onMeasure = useCallback((rect: BoundingRect): void => {
    setPanelRect((previous) =>
      previous !== null && previous.width === rect.width && previous.height >= rect.height
        ? previous
        : rect,
    );
  }, []);

  const position = useFloatingPosition({
    open: open && !sheet,
    anchorRect,
    floatingRect: {
      x: 0,
      y: 0,
      width: panelRect?.width ?? anchorRect?.width ?? 0,
      height: panelRect?.height ?? Math.min(maxHeight, expectedHeight),
    },
    placement: align === "center" || align === "stretch" ? side : `${side}-${align}`,
    direction,
    offset,
  });
  const opensUpward = position.side === "top";
  const { availableWidth } = position;
  const left = anchorRect === null ? null : position.x - anchorRect.x;
  const sheetPadding = tokens.spacing["3"] ?? 12;
  const sheetLayer = layout.zIndex.modal;

  const style = useMemo((): PrimitiveStyle => {
    const pointerEvents = inert ? "none" : "auto";
    if (sheet) {
      return {
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        padding: sheetPadding,
        boxSizing: "border-box",
        zIndex: sheetLayer,
        pointerEvents,
      };
    }
    const base: PrimitiveStyle = {
      position: "absolute",
      ...(opensUpward
        ? { bottom: "100%", marginBottom: offset }
        : { top: "100%", marginTop: offset }),
      zIndex,
      pointerEvents,
    };
    if (align === "stretch") {
      return { ...base, left: 0, right: 0 };
    }
    const edge = align === "end" ? { insetInlineEnd: 0 } : { insetInlineStart: 0 };
    return {
      ...base,
      ...(left === null ? edge : { left }),
      width: "max-content",
      maxWidth: availableWidth,
    };
  }, [
    align,
    availableWidth,
    inert,
    left,
    offset,
    opensUpward,
    sheet,
    sheetLayer,
    sheetPadding,
    zIndex,
  ]);

  const sheetMargin = sheetPadding * 2 + (layout.safeArea === "none" ? 0 : safeAreaHeight);
  // A sheet has the whole window, whatever room there was beside the anchor before.
  const room = sheet && viewport.height > 0 ? viewport.height - sheetMargin : position.maxHeight;

  return {
    isOpen: open,
    isSheet: sheet,
    opensUpward,
    maxHeight: Math.min(maxHeight, room),
    transformOrigin: position.transformOrigin,
    style,
    onMeasure,
  };
}
