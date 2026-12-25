import { InteractionController, useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig } from "@voloux/ui/surface";

import { UiLabelStyleResolver } from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { DatePickerActionButtonProps } from "../types/date_picker_action_button_props.js";

export function DatePickerActionButton(props: DatePickerActionButtonProps): ReactElement {
  const { label, ariaPressed, disabled = false, style, testId } = props;
  const { pressScale, pressOpacity, reducedMotion, onPress } = props;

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
        ariaPressed={ariaPressed}
        disabled={disabled}
        onHoverIn={() => {
          interactionController.send({ type: "POINTER_ENTER", pointerType: "fine" });
        }}
        onHoverOut={() => {
          interactionController.send({ type: "POINTER_LEAVE" });
          interactionController.send({ type: "POINTER_CANCEL" });
        }}
        onPress={onPress}
        onPressIn={() => {
          interactionController.send({ type: "POINTER_DOWN", pointerType: "fine" });
        }}
        onPressOut={() => {
          interactionController.send({ type: "POINTER_UP" });
        }}
        style={{
          ...style,
          ...(disabled
            ? { cursor: "not-allowed", opacity: config.interaction.disabledOpacity }
            : undefined),
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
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
