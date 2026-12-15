import { useCallback, useContext, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { ButtonGroupContext } from "../../button-group/context/button-group-context.js";
import { resolveButtonMetrics } from "../styles/resolve-button-metrics.js";
import { resolveFontWeight } from "../styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { ButtonProps } from "../types/button-props.js";

function deriveButtonSurfaceState(
  disabled: boolean,
  loading: boolean,
  pressed: boolean,
  focused: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (loading) {
    return "loading";
  }
  if (pressed) {
    return "press";
  }
  if (focused) {
    return "focus";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function Button(props: ButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const group = useContext(ButtonGroupContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const emphasis = props.emphasis ?? group?.emphasis ?? config.defaults.button.emphasis;
  const resolvedTone = props.success === true ? "success" : (props.tone ?? group?.tone ?? "brand");
  const size = props.size ?? group?.size ?? "md";
  const isDisabled = props.disabled === true || group?.disabled === true;
  const isLoading = props.loading === true;
  const isFocusableWhenDisabled = props.focusableWhenDisabled === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const isAttached = group?.attached === true;

  const metrics = useMemo(() => resolveButtonMetrics(tokens, size), [tokens, size]);
  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const ripple = usePressRipple(
    config.interaction.press.effect === "ripple" && !isEffectivelyDisabled,
    reducedMotion,
  );
  const magnetic = useMagneticHover(
    config.interaction.hover.magnetism,
    isEffectivelyDisabled,
    reducedMotion,
  );

  const surfaceState = deriveButtonSurfaceState(isDisabled, isLoading, pressed, focused, hovered);

  const { onPress } = props;

  const handlePress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    haptics.trigger("impactLight");
    if (onPress !== undefined) {
      onPress();
    }
  }, [isEffectivelyDisabled, haptics, onPress]);

  const handlePressIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      setPressed(true);
    }
  }, [isEffectivelyDisabled]);

  const handlePressOut = useCallback((): void => {
    setPressed(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      setHovered(true);
    }
  }, [isEffectivelyDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setPressed(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setPressed(false);
  }, []);

  const buttonWrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: props.fullWidth === true ? "flex" : "inline-flex",
      width: props.fullWidth === true ? "100%" : undefined,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      textDecoration: "none",
      boxSizing: "border-box",
    };

    if (group?.attached === true) {
      const attachedElevation: PrimitiveStyle = {
        position: "relative",
        zIndex: hovered || focused || pressed ? 1 : 0,
      };
      if (group.orientation === "vertical") {
        return { ...base, ...attachedElevation, width: "100%", marginTop: -1 };
      }
      return { ...base, ...attachedElevation, marginInlineStart: -1 };
    }

    return base;
  }, [props.fullWidth, group, hovered, focused, pressed]);

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      width: props.fullWidth === true || isAttached ? "100%" : undefined,
      minHeight: metrics.height,
      paddingInline: metrics.paddingInline,
      gap: metrics.gap,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily.sans.join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${metrics.lineHeight}px`,
      letterSpacing: `${metrics.letterSpacing}em`,
      fontWeight: resolveFontWeight(config.typography.weights.medium),
      whiteSpace: "nowrap",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    props.fullWidth,
    isAttached,
    metrics,
    config.typography.fontFamily.sans,
    config.typography.weights.medium,
    props.style,
  ]);

  const leadingSlot = useMemo(() => {
    if (isLoading) {
      return (
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            alignItems: "center",
            animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
          }}
        >
          <StructuralIcon name="refresh" size={metrics.iconSize} />
        </Box>
      );
    }
    if (props.success === true) {
      return (
        <Box
          ariaHidden
          style={{
            position: "relative",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            animation: reducedMotion
              ? undefined
              : "vx-bump var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
          }}
        >
          {!reducedMotion ? (
            <Box
              ariaHidden
              style={{
                position: "absolute",
                inset: -3,
                borderRadius: tokens.radii.full,
                borderWidth: 1.5,
                borderStyle: "solid",
                borderColor: "currentColor",
                pointerEvents: "none",
                animation:
                  "vx-burst var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-exit) forwards",
              }}
            />
          ) : null}
          <StructuralIcon name="check" size={metrics.iconSize} />
        </Box>
      );
    }
    if (props.leadingIcon !== undefined) {
      return (
        <Box ariaHidden style={{ display: "inline-flex", alignItems: "center" }}>
          {props.leadingIcon}
        </Box>
      );
    }
    return null;
  }, [
    isLoading,
    reducedMotion,
    props.success,
    props.leadingIcon,
    metrics.iconSize,
    tokens.radii.full,
  ]);

  const nativeDisabled = isEffectivelyDisabled && !isFocusableWhenDisabled;
  const ariaDisabled = isEffectivelyDisabled && isFocusableWhenDisabled;

  return (
    <PressablePrimitive
      ariaControls={props.ariaControls}
      ariaDescribedBy={props.ariaDescribedBy}
      ariaDisabled={ariaDisabled ? true : undefined}
      ariaExpanded={props.ariaExpanded}
      ariaHasPopup={props.ariaHasPopup}
      ariaLabel={props.ariaLabel}
      ariaPressed={props.ariaPressed}
      disabled={nativeDisabled}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={props.ref}
      style={buttonWrapperStyle}
      testId={props.testId}
      type={props.type ?? "button"}
    >
      <Box
        onPointerDown={ripple.triggerRipple}
        onPointerLeave={magnetic.onPointerLeave}
        onPointerMove={magnetic.onPointerMove}
        style={{ display: "inline-flex", width: "100%" }}
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ display: "inline-flex", width: "100%" }}
          tier="micro"
          translateX={magnetic.offsetX}
          translateY={pressMotion.translateY + magnetic.offsetY}
        >
          <SurfaceFrame
            as="span"
            emphasis={emphasis}
            radius={isAttached ? 0 : metrics.radius}
            sheen={emphasis === "solid" && !isEffectivelyDisabled}
            state={surfaceState}
            style={surfaceStyle}
            suppressTransform
            tier="raised"
            tone={resolvedTone}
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
            {leadingSlot}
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
          </SurfaceFrame>
        </MotionView>
      </Box>
    </PressablePrimitive>
  );
}
