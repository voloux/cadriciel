import { InteractionController, useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { DurationPresetButtonProps } from "../types/duration_preset_button_props.js";

export function DurationPresetButton(props: DurationPresetButtonProps): ReactElement {
  const {
    label,
    isSelected,
    disabled,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onPress,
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
      style={{ display: "inline-flex" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaPressed={isSelected}
        disabled={disabled}
        expandHitTarget
        onHoverIn={() => {
          if (!disabled) {
            interactionController.send({ type: "POINTER_ENTER", pointerType: "fine" });
          }
        }}
        onHoverOut={() => {
          interactionController.send({ type: "POINTER_LEAVE" });
          interactionController.send({ type: "POINTER_CANCEL" });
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
          cursor: disabled ? "not-allowed" : "pointer",
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <TextPrimitive as="span">{label}</TextPrimitive>
      </PressablePrimitive>
    </MotionView>
  );
}
