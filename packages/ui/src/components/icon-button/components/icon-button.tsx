import { useCallback, useContext, useId, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { renderIconSlot } from "../../../utils/render-icon-slot.js";
import { ButtonGroupContext } from "../../button-group/context/button-group-context.js";
import { resolveIconButtonRadius } from "../styles/resolve-icon-button-radius.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { IconButtonProps } from "../types/icon-button-props.js";

function deriveIconButtonState(
  disabled: boolean,
  loading: boolean,
  pressed: boolean,
  focused: boolean,
  active: boolean,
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
  if (active) {
    return "selected";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function IconButton(props: IconButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const group = useContext(ButtonGroupContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const tooltipId = useId();

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [focusVisible, setFocusVisible] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const size = props.size ?? group?.size ?? "md";
  const emphasis = props.emphasis ?? group?.emphasis ?? config.defaults.button.emphasis;
  const tone = props.tone ?? group?.tone ?? "neutral";
  const shape = props.shape ?? "rounded";
  const isActive = props.active === true;
  const isDisabled = props.disabled === true || group?.disabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const isAttached = group?.attached === true;
  const isFocusableWhenDisabled = props.focusableWhenDisabled === true;

  const dimension = tokens.controlHeights[size];
  const radius = isAttached ? 0 : resolveIconButtonRadius(tokens, dimension, shape);
  const minTouchTarget = config.geometry.touchTargetMin;
  const hitSlop = Math.max(0, Math.ceil((minTouchTarget - dimension) / 2));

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

  const surfaceState = deriveIconButtonState(
    isDisabled,
    isLoading,
    pressed,
    focusVisible,
    isActive,
    hovered,
  );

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
    setFocused(true);
    setFocusVisible(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    setFocusVisible(false);
    setPressed(false);
  }, []);

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: dimension,
      height: dimension,
      boxSizing: "border-box",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [dimension, props.style]);

  const showTooltip =
    props.tooltip !== undefined && props.tooltip.length > 0 && (hovered || focused);

  const iconSize = Math.max(14, Math.round(dimension * 0.5));
  const rawIcon = isActive && props.activeIcon !== undefined ? props.activeIcon : props.icon;
  const renderedIcon = isLoading ? (
    <Box
      ariaHidden
      style={{
        display: "inline-flex",
        alignItems: "center",
        animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
      }}
    >
      <StructuralIcon name="refresh" size={iconSize} strokeWidth={config.icons.strokeWidth} />
    </Box>
  ) : (
    renderIconSlot(rawIcon, { size: iconSize, strokeWidth: config.icons.strokeWidth })
  );

  const nativeDisabled = isEffectivelyDisabled && !isFocusableWhenDisabled;
  const ariaDisabled = isEffectivelyDisabled && isFocusableWhenDisabled;

  return (
    <Box style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      <PressablePrimitive
        ariaDescribedBy={showTooltip ? tooltipId : undefined}
        ariaDisabled={ariaDisabled ? true : undefined}
        ariaLabel={props.ariaLabel}
        ariaPressed={props.active !== undefined ? isActive : undefined}
        disabled={nativeDisabled}
        hitSlop={hitSlop}
        id={props.id}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onHoverIn={handleHoverIn}
        onHoverOut={handleHoverOut}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        ref={props.ref}
        style={{
          display: "inline-flex",
          padding: 0,
          margin: 0,
          borderWidth: 0,
          backgroundColor: "transparent",
          minWidth: minTouchTarget,
          minHeight: minTouchTarget,
          alignItems: "center",
          justifyContent: "center",
        }}
        testId={props.testId}
        type={props.type ?? "button"}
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
              radius={radius}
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
                ariaHidden
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: isActive && !reducedMotion ? "scale(1.06)" : "scale(1)",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
              >
                {renderedIcon}
              </Box>
            </SurfaceFrame>
          </MotionView>
        </Box>
      </PressablePrimitive>
      {showTooltip ? (
        <Box
          id={tooltipId}
          role="tooltip"
          style={{
            position: "absolute",
            bottom: "100%",
            left: "50%",
            transform: "translateX(-50%)",
            marginBottom: tokens.spacing["1.5"] ?? 6,
            zIndex: config.layout.zIndex.tooltip,
            pointerEvents: "none",
          }}
        >
          <Box
            style={{
              display: "inline-flex",
              transformOrigin: "bottom center",
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both",
            }}
          >
            <SurfaceFrame
              emphasis="solid"
              radius={tokens.radii.sm}
              style={{
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: tokens.spacing["1"] ?? 4,
                whiteSpace: "nowrap",
              }}
              tier="floating"
              tone="neutral"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${tokens.typography.xs.lineHeight}px`,
                }}
              >
                {props.tooltip}
              </TextPrimitive>
            </SurfaceFrame>
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}
