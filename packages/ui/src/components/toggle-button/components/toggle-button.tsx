import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { ButtonGroupContext } from "../../button-group/context/button-group-context.js";
import { resolveButtonMetrics } from "../../button/styles/resolve-button-metrics.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { ToggleButtonProps } from "../types/toggle-button-props.js";

function deriveToggleSurfaceState(
  disabled: boolean,
  activePress: boolean,
  focused: boolean,
  selected: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (activePress) {
    return "press";
  }
  if (focused) {
    return "focus";
  }
  if (selected) {
    return "selected";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function ToggleButton(props: ToggleButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const group = useContext(ButtonGroupContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const [uncontrolledPressed, setUncontrolledPressed] = useState(props.defaultPressed === true);
  const [hovered, setHovered] = useState(false);
  const [activePress, setActivePress] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const buttonNodeRef = useRef<unknown>(null);

  const isControlled = props.pressed !== undefined;
  const isPressed = props.pressed ?? uncontrolledPressed;
  const isDisabled = props.disabled === true || group?.disabled === true;
  const isAttached = group?.attached === true;

  const { ref: forwardedRef } = props;
  const assignButtonRef = useCallback(
    (node: unknown): void => {
      buttonNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const reportSelectedElement = group?.reportSelectedElement;
  useEffect(() => {
    const node = buttonNodeRef.current;
    if (reportSelectedElement === undefined || node === null) {
      return undefined;
    }
    reportSelectedElement(node, isPressed);
    return (): void => {
      reportSelectedElement(node, false);
    };
  }, [isPressed, reportSelectedElement]);

  const size = props.size ?? group?.size ?? "md";
  const tone = props.tone ?? group?.tone ?? "brand";
  const emphasis = props.emphasis ?? group?.emphasis ?? config.defaults.button.emphasis;

  const metrics = useMemo(() => resolveButtonMetrics(tokens, size), [tokens, size]);
  const pressMotion = usePressMotion({
    pressed: activePress,
    hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const ripple = usePressRipple(
    config.interaction.press.effect === "ripple" && !isDisabled,
    reducedMotion,
  );
  const magnetic = useMagneticHover(config.interaction.hover.magnetism, isDisabled, reducedMotion);

  const surfaceState = deriveToggleSurfaceState(
    isDisabled,
    activePress,
    focused,
    isPressed,
    hovered,
  );

  const { onPressedChange } = props;

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const next = !isPressed;
    if (!isControlled) {
      setUncontrolledPressed(next);
    }
    haptics.trigger("selection");
    if (onPressedChange !== undefined) {
      onPressedChange(next);
    }
  }, [isDisabled, isPressed, isControlled, haptics, onPressedChange]);

  const handlePressIn = useCallback((): void => {
    if (!isDisabled) {
      setActivePress(true);
    }
  }, [isDisabled]);

  const handlePressOut = useCallback((): void => {
    setActivePress(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setActivePress(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setActivePress(false);
  }, []);

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: metrics.height,
      paddingInline: metrics.paddingInline,
      gap: metrics.gap,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily.sans.join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${metrics.lineHeight}px`,
      fontWeight: resolveFontWeight(config.typography.weights.medium),
      whiteSpace: "nowrap",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [metrics, config.typography.fontFamily.sans, config.typography.weights.medium, props.style]);

  return (
    <PressablePrimitive
      ariaLabel={props.ariaLabel}
      ariaPressed={props.ariaPressed ?? isPressed}
      disabled={isDisabled}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={assignButtonRef}
      style={{
        position: group !== null ? "relative" : undefined,
        zIndex: group !== null ? 1 : undefined,
        display: "inline-flex",
        padding: 0,
        margin: 0,
        borderWidth: 0,
        backgroundColor: "transparent",
      }}
      testId={props.testId}
      type="button"
    >
      <Box
        onPointerDown={ripple.triggerRipple}
        onPointerLeave={magnetic.onPointerLeave}
        onPointerMove={magnetic.onPointerMove}
        style={{ display: "inline-flex" }}
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ display: "inline-flex" }}
          tier="micro"
          translateX={magnetic.offsetX}
          translateY={pressMotion.translateY + magnetic.offsetY}
        >
          <SurfaceFrame
            as="span"
            emphasis={emphasis}
            radius={isAttached ? 0 : metrics.radius}
            state={surfaceState}
            style={surfaceStyle}
            suppressTransform
            tier="raised"
            tone={tone}
          >
            {ripple.ripples.map((wave) => (
              <Box
                ariaHidden
                key={wave.id}
                style={{
                  position: "absolute",
                  left: wave.centered === true ? "50%" : wave.x - wave.size / 2,
                  top: wave.centered === true ? "50%" : wave.y - wave.size / 2,
                  marginLeft: wave.centered === true ? -wave.size / 2 : undefined,
                  marginTop: wave.centered === true ? -wave.size / 2 : undefined,
                  width: wave.size,
                  height: wave.size,
                  borderRadius: tokens.radii.full,
                  backgroundColor: "currentColor",
                  pointerEvents: "none",
                  animation:
                    "vx-ripple var(--vx-motion-spring-standard-duration) var(--vx-motion-ease-exit) forwards",
                }}
              />
            ))}
            <Box
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: metrics.gap,
                animation:
                  isPressed && !reducedMotion
                    ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : undefined,
              }}
            >
              {props.leadingIcon !== undefined ? (
                <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
                  {props.leadingIcon}
                </Box>
              ) : null}
              {props.children !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: metrics.fontSize,
                    lineHeight: `${metrics.lineHeight}px`,
                    fontWeight: resolveFontWeight(config.typography.weights.medium),
                  }}
                >
                  {props.children}
                </TextPrimitive>
              ) : null}
              {props.trailingIcon !== undefined ? (
                <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
                  {props.trailingIcon}
                </Box>
              ) : null}
            </Box>
          </SurfaceFrame>
        </MotionView>
      </Box>
    </PressablePrimitive>
  );
}
