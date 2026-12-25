import { InteractionController, useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig } from "@voloux/ui/surface";

import { UiLabelStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { DateRangeActionButtonProps } from "../types/date_range_action_button_props.js";

export function DateRangeActionButton(props: DateRangeActionButtonProps): ReactElement {
  const {
    label,
    ariaLabel,
    ariaPressed,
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
  } = props;

  const config = useVolouxConfig();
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
      style={{ display: "inline-flex" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaLabel={ariaLabel}
        ariaPressed={ariaPressed}
        disabled={disabled}
        expandHitTarget
        onBlur={onBlur}
        onFocus={onFocus}
        onHoverIn={() => {
          if (!disabled) {
            interactionController.send({ type: "POINTER_ENTER", pointerType: "fine" });
            onHoverIn?.();
          }
        }}
        onHoverOut={() => {
          interactionController.send({ type: "POINTER_LEAVE" });
          interactionController.send({ type: "POINTER_CANCEL" });
          onHoverOut?.();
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
        <TextPrimitive as="span" style={UiLabelStyleResolver.resolveButton(config)}>
          {label}
        </TextPrimitive>
      </PressablePrimitive>
    </MotionView>
  );
}
