import { PressablePrimitive } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { PressTargetProps } from "../types/press_target_props.js";

/**
 * The button of a pressable card. It lies behind the content instead of around it, because a screen
 * reader treats everything inside a button as plain text and would hide the card's own controls.
 *
 * Place it first in a positioned container, give the content `position: "relative"`, and draw the
 * focus ring on the container.
 */
export function PressTarget(props: PressTargetProps): ReactElement {
  return (
    <PressablePrimitive
      ariaLabel={props.ariaLabel}
      ariaLabelledBy={props.ariaLabel === undefined ? props.ariaLabelledBy : undefined}
      ariaPressed={props.ariaPressed}
      disabled={props.disabled}
      onBlur={props.onBlur}
      onFocus={props.onFocus}
      onPress={props.onPress}
      onPressIn={props.onPressIn}
      onPressOut={props.onPressOut}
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
      testId={props.testId}
      type="button"
    />
  );
}
