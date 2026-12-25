import { useLayoutEffect, useRef } from "react";

import { AnchorLayerPrimitive, Box, MeasuredView, SafeAreaPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig } from "@voloux/ui/surface";

import { DomInteractionController } from "../../../controllers/dom_interaction_controller.js";

import type { ReactElement } from "react";

import type { AnchoredPanelProps } from "../types/anchored_panel_props.js";

/**
 * Holds the panel of a control, such as the options of a select, above everything else and next to
 * the control. Place it in the positioned element that the panel belongs to.
 */
export function AnchoredPanel(props: AnchoredPanelProps): ReactElement {
  const { position, passive, keepsFocus = passive === true, onRequestClose, children } = props;
  const { isSheet, onMeasure } = position;
  const { layout } = useVolouxConfig();
  const panelRef = useRef<unknown>(null);

  // Measured before the browser paints as well, so that the panel never shows on one side first
  // and then jumps to the other one.
  useLayoutEffect(() => {
    if (!isSheet) {
      DomInteractionController.measureElement(panelRef.current, onMeasure);
    }
  }, [isSheet, onMeasure]);

  return (
    <AnchorLayerPrimitive onRequestClose={onRequestClose} passive={passive} sheet={isSheet}>
      <Box
        onMouseDown={
          keepsFocus ? DomInteractionController.keepFocus : DomInteractionController.keepFocusInside
        }
        ref={panelRef}
        style={position.style}
      >
        {isSheet ? (
          <SafeAreaPrimitive edges={layout.safeArea === "none" ? [] : ["bottom"]}>
            {children}
          </SafeAreaPrimitive>
        ) : (
          <MeasuredView onMeasure={onMeasure}>{children}</MeasuredView>
        )}
      </Box>
    </AnchorLayerPrimitive>
  );
}
