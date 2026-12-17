import { useRef } from "react";

import { InteractionController, useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { Icon, PressablePrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig } from "@voloux/ui/surface";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { DurationStepButtonProps } from "../types/duration_step_button_props.js";

export function DurationStepButton(props: DurationStepButtonProps): ReactElement {
  const {
    ariaLabel,
    disabled,
    iconName,
    hoverBackgroundColor,
    hoverColor,
    style,
    testId,
    pressScale,
    pressOpacity,
    reducedMotion,
    onPress,
    onHoldStart,
    onHoldEnd,
  } = props;

  const [interaction, interactionController] = useMvcController<
    InteractionState,
    InteractionController
  >(() => new InteractionController());
  const heldRef = useRef(false);
  const holdEnabled = useVolouxConfig().interaction.scrubbing.enabled;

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
        disabled={disabled}
        onHoverIn={() => {
          if (!disabled) {
            interactionController.send({ type: "POINTER_ENTER", pointerType: "fine" });
          }
        }}
        onHoverOut={() => {
          interactionController.send({ type: "POINTER_LEAVE" });
          interactionController.send({ type: "POINTER_CANCEL" });
          if (heldRef.current) {
            onHoldEnd?.();
          }
        }}
        onKeyDown={() => {
          heldRef.current = false;
        }}
        onPress={() => {
          if (heldRef.current) {
            heldRef.current = false;
            return;
          }
          onPress();
        }}
        onPressIn={() => {
          if (!disabled) {
            interactionController.send({ type: "POINTER_DOWN", pointerType: "fine" });
            if (holdEnabled && onHoldStart !== undefined) {
              heldRef.current = true;
              onHoldStart();
            }
          }
        }}
        onPressOut={() => {
          interactionController.send({ type: "POINTER_UP" });
          onHoldEnd?.();
        }}
        style={{
          ...style,
          backgroundColor:
            interaction.hovered && !disabled ? hoverBackgroundColor : style.backgroundColor,
          color: interaction.hovered && !disabled ? hoverColor : style.color,
          cursor: disabled ? "not-allowed" : "pointer",
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={testId}
        type="button"
      >
        <Icon name={iconName} size={14} />
      </PressablePrimitive>
    </MotionView>
  );
}
