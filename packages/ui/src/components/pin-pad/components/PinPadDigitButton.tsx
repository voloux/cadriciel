import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame } from "@voloux/ui/surface";

import { usePressRipple } from "../../../hooks/use-press-ripple/index.js";

import type { ReactElement } from "react";

import type { PinPadDigitButtonProps } from "../types/pin_pad_digit_button_props.js";

export function PinPadDigitButton(props: PinPadDigitButtonProps): ReactElement {
  const pressMotion = usePressMotion({
    pressed: props.isPressed,
    hovered: props.isHovered,
    disabled: props.isDisabled,
    pressScale: props.pressScale,
    pressOpacity: props.pressOpacity,
    hoverLift: 0,
    reducedMotion: props.reducedMotion,
  });
  const { ripples, triggerRipple } = usePressRipple(!props.isDisabled, props.reducedMotion);

  return (
    <MotionView
      durationScale={props.durationScale}
      opacity={pressMotion.opacity}
      reducedMotion={props.reducedMotionMode}
      scale={pressMotion.scale}
      style={{ display: "inline-flex" }}
      tier="micro"
    >
      <PressablePrimitive
        ariaLabel={`Digit ${props.digit}`}
        disabled={props.isDisabled}
        onBlur={() => {
          props.onFocusChange(null);
          props.onPressChange(null);
        }}
        onFocus={() => {
          props.onFocusChange(props.keyId);
        }}
        onHoverIn={() => {
          if (!props.isDisabled) {
            props.onHoverChange(props.keyId);
          }
        }}
        onHoverOut={() => {
          props.onHoverChange(null);
          props.onPressChange(null);
        }}
        onPress={() => {
          props.onDigitPress(props.digit);
        }}
        onPressIn={() => {
          if (!props.isDisabled) {
            props.onPressChange(props.keyId);
            triggerRipple();
          }
        }}
        onPressOut={() => {
          props.onPressChange(null);
        }}
        style={{
          padding: 0,
          margin: 0,
          borderWidth: 0,
          borderRadius: props.radiusFull,
          backgroundColor: "transparent",
          boxShadow: props.isFocused ? props.focusRingShadow : undefined,
          outline: "none",
          cursor: props.isDisabled ? "not-allowed" : "pointer",
        }}
        suppressDefaultFocusRing
        testId={props.testId}
        type="button"
      >
        <SurfaceFrame
          as="span"
          distinct
          emphasis="soft"
          radius={props.radiusFull}
          state={props.surfaceState}
          style={{
            position: "relative",
            overflow: "hidden",
            width: props.keySize,
            height: props.keySize,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          tier="raised"
        >
          {ripples.map((ripple) => (
            <TextPrimitive
              as="span"
              key={ripple.id}
              style={{
                position: "absolute",
                left: ripple.centered === true ? "50%" : ripple.x - ripple.size / 2,
                top: ripple.centered === true ? "50%" : ripple.y - ripple.size / 2,
                marginLeft: ripple.centered === true ? -ripple.size / 2 : undefined,
                marginTop: ripple.centered === true ? -ripple.size / 2 : undefined,
                width: ripple.size,
                height: ripple.size,
                borderRadius: 9999,
                backgroundColor: props.rippleColor,
                pointerEvents: "none",
                animation:
                  "vx-ripple var(--vx-motion-spring-standard-duration) var(--vx-motion-ease-standard) forwards",
              }}
            />
          ))}
          <TextPrimitive
            as="span"
            style={{
              fontSize: props.fontSize,
              fontWeight: props.fontWeight,
              fontVariantNumeric: "tabular-nums",
              color: props.textColor,
            }}
          >
            {props.digit}
          </TextPrimitive>
        </SurfaceFrame>
      </PressablePrimitive>
    </MotionView>
  );
}
