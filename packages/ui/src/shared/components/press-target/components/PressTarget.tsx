import { PressablePrimitive } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { PressTargetProps } from "../types/press_target_props.js";

/**
 * The button of a pressable card, or the control of a label with links. It lies behind the content
 * instead of around it, because a screen reader treats everything inside a button as plain text and
 * would hide the controls in there.
 *
 * Place it first in a positioned container, give the content `position: "relative"`, and draw the
 * focus ring on the container.
 */
export function PressTarget(props: PressTargetProps): ReactElement {
  const { ariaLabel, ariaLabelledBy, labelText, ...target } = props;
  return (
    <PressablePrimitive
      {...target}
      ariaLabel={ariaLabel ?? labelText}
      ariaLabelledBy={ariaLabel === undefined ? ariaLabelledBy : undefined}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        padding: 0,
        borderWidth: 0,
        backgroundColor: "transparent",
        outline: "none",
      }}
      suppressDefaultFocusRing
      type="button"
    />
  );
}
