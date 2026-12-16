import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { ButtonGroupContext } from "../../button-group/context/button-group-context.js";
import { resolveButtonMetrics } from "../../button/styles/resolve-button-metrics.js";
import { resolveButtonTextStyle } from "../../button/styles/resolve-button-text-style.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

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
  const emphasis = props.emphasis ?? group?.emphasis ?? (isPressed ? "soft" : "outline");

  const metrics = useMemo(
    () =>
      resolveButtonMetrics(tokens, size, config.typography.baseSize, config.defaults.button.shape),
    [tokens, size, config.typography.baseSize, config.defaults.button.shape],
  );
  const textStyle = resolveButtonTextStyle(config, metrics.letterSpacing);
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
    magnetic.onPointerLeave();
  }, [magnetic]);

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
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${metrics.lineHeight}px`,
      fontWeight: textStyle.fontWeight,
      whiteSpace: "nowrap",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    metrics,
    config.typography.fontFamily,
    config.typography.roles.ui,
    textStyle.fontWeight,
    props.style,
  ]);

  return (
    <Box
      onPointerDown={ripple.triggerRipple}
      onPointerEnter={handleHoverIn}
      onPointerLeave={handleHoverOut}
      onPointerMove={magnetic.onPointerMove}
      style={{
        position: group !== null ? "relative" : undefined,
        zIndex: group !== null ? 1 : undefined,
        display: "inline-flex",
      }}
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{ display: "inline-flex" }}
        tier="micro"
        translateX={magnetic.offsetX}
        translateY={pressMotion.translateY + magnetic.offsetY}
      >
        <PressablePrimitive
          ariaLabel={props.ariaLabel}
          ariaPressed={props.ariaPressed ?? isPressed}
          disabled={isDisabled}
          id={props.id}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          ref={assignButtonRef}
          style={{
            display: "inline-flex",
            padding: 0,
            margin: 0,
            borderWidth: 0,
            backgroundColor: "transparent",
          }}
          suppressDefaultFocusRing
          testId={props.testId}
          type="button"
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
              <TextPrimitive
                as="span"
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
                    "vx-ripple var(--vx-motion-spring-standard-duration) var(--vx-motion-ease-standard) forwards",
                }}
              />
            ))}
            <TextPrimitive
              as="span"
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
                <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
                  {props.leadingIcon}
                </TextPrimitive>
              ) : null}
              {props.children !== undefined ? (
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: metrics.fontSize,
                    lineHeight: `${metrics.lineHeight}px`,
                    fontWeight: textStyle.fontWeight,
                    textTransform: textStyle.textTransform,
                    letterSpacing: textStyle.letterSpacing,
                  }}
                >
                  {props.children}
                </TextPrimitive>
              ) : null}
              {props.trailingIcon !== undefined ? (
                <TextPrimitive as="span" style={{ display: "inline-flex", alignItems: "center" }}>
                  {props.trailingIcon}
                </TextPrimitive>
              ) : null}
            </TextPrimitive>
          </SurfaceFrame>
        </PressablePrimitive>
      </MotionView>
    </Box>
  );
}
