import { useState } from "react";

import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { SurfaceFrame } from "@voloux/ui/surface";

import { Checkbox } from "../../checkbox/index.js";

import type { ReactElement } from "react";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CheckboxCardItemProps } from "../types/checkbox_card_item_props.js";

export function CheckboxCardItem(cardProps: CheckboxCardItemProps): ReactElement {
  const {
    option,
    isChecked,
    isItemDisabled,
    itemTestId,
    tone,
    unselectedEmphasis,
    padding,
    radius,
    pressScale,
    pressOpacity,
    reducedMotion,
    onToggle,
  } = cardProps;
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isItemDisabled,
    pressScale,
    pressOpacity,
    hoverLift: 1,
    reducedMotion,
  });

  let cardState: SurfaceInteractionState = "rest";
  if (isItemDisabled) {
    cardState = "disabled";
  } else if (pressed) {
    cardState = "press";
  } else if (isChecked) {
    cardState = "selected";
  } else if (hovered) {
    cardState = "hover";
  }

  return (
    <Box
      onPointerCancel={() => {
        setPressed(false);
      }}
      onPointerDown={() => {
        if (!isItemDisabled) {
          setPressed(true);
        }
      }}
      onPointerEnter={() => {
        if (!isItemDisabled) {
          setHovered(true);
        }
      }}
      onPointerLeave={() => {
        setHovered(false);
        setPressed(false);
      }}
      onPointerUp={() => {
        setPressed(false);
      }}
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        <SurfaceFrame
          emphasis={isChecked ? "soft" : unselectedEmphasis}
          padding={0}
          radius={radius}
          state={cardState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tier="raised"
          tone={isChecked ? tone : "neutral"}
        >
          <Checkbox
            checked={isChecked}
            description={option.description}
            disabled={isItemDisabled}
            label={option.label}
            onCheckedChange={() => {
              onToggle(option.value);
            }}
            style={{
              alignItems: "flex-start",
              width: "100%",
              padding,
              boxSizing: "border-box",
              // The card surface fades the whole option when disabled.
              opacity: 1,
            }}
            testId={itemTestId}
            tone={tone}
          />
        </SurfaceFrame>
      </MotionView>
    </Box>
  );
}
