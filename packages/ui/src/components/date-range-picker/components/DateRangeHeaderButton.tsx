import { InteractionController, useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { PressablePrimitive } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { DateRangeHeaderButtonProps } from "../types/date_range_header_button_props.js";

export function DateRangeHeaderButton(props: DateRangeHeaderButtonProps): ReactElement {
  const {
    ariaLabel,
    hitSlop,
    disabled,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
    onPress,
    children,
  } = props;

  const [interaction, interactionController] = useMvcController<
    InteractionState,
    InteractionController
  >(() => new InteractionController());

  const pressMotion = usePressMotion({
    pressed: interaction.pressed,
    hovered: interaction.hovered,
    disabled,
    pressScale,
    pressOpacity,
    hoverLift: 0,
    reducedMotion,
  });

  return (
    <MotionView
      opacity={pressMotion.opacity}
      scale={pressMotion.scale}
      style={{ display: "inline-flex", justifyContent: "center" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaLabel={ariaLabel}
        disabled={disabled}
        expandHitTarget
        hitSlop={hitSlop}
        onBlur={onBlur}
        onFocus={onFocus}
        onHoverIn={() => {
          if (!disabled) {
            interactionController.send({ type: "POINTER_ENTER", pointerType: "fine" });
            onHoverIn();
          }
        }}
        onHoverOut={() => {
          interactionController.send({ type: "POINTER_LEAVE" });
          interactionController.send({ type: "POINTER_CANCEL" });
          onHoverOut();
        }}
        onPress={onPress}
        onPressIn={() => {
          if (!disabled) {
            interactionController.send({ type: "POINTER_DOWN", pointerType: "fine" });
          }
        }}
        onPressOut={() => {
          interactionController.send({ type: "POINTER_UP" });
        }}
        style={{
          ...style,
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        {children}
      </PressablePrimitive>
    </MotionView>
  );
}
