import { useCallback, useContext, useId, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { renderIconSlot } from "../../../utils/render-icon-slot.js";
import { ButtonGroupContext } from "../../button-group/context/button-group-context.js";
import { resolveIconButtonRadius } from "../styles/resolve-icon-button-radius.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ButtonSize } from "../../button/types/button-size.js";
import type { IconButtonProps } from "../types/icon-button-props.js";

const ICON_BUTTON_SIZE_BY_SIZE: Record<ButtonSize, number> = {
  xs: 14,
  sm: 15,
  md: 16,
  lg: 18,
  xl: 20,
};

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
  // Without an explicit `shape` prop the brand-wide button shape applies, so pill and
  // sharp presets restyle icon buttons together with every other button.
  const configShape = config.defaults.button.shape;
  let radius = resolveIconButtonRadius(tokens, dimension, shape, config.geometry.borderRadiusCap);
  if (isAttached || (props.shape === undefined && configShape === "sharp")) {
    radius = 0;
  } else if (props.shape === undefined && configShape === "pill") {
    radius = tokens.radii.full;
  }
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
    magnetic.onPointerLeave();
  }, [magnetic]);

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

  const iconSize = ICON_BUTTON_SIZE_BY_SIZE[size];
  const rawIcon = isActive && props.activeIcon !== undefined ? props.activeIcon : props.icon;
  const renderedIcon = isLoading ? (
    <TextPrimitive
      as="span"
      style={{
        display: "inline-flex",
        alignItems: "center",
        animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
      }}
    >
      <Icon name="arrow-clockwise" size={iconSize} />
    </TextPrimitive>
  ) : (
    renderIconSlot(rawIcon, { size: iconSize })
  );

  // Loading keeps the button focusable (aria-disabled) so focus is not dropped mid-action.
  const nativeDisabled = isDisabled && !isFocusableWhenDisabled;
  const ariaDisabled = isEffectivelyDisabled && !nativeDisabled;

  return (
    <Box style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      <Box
        onPointerDown={ripple.triggerRipple}
        onPointerEnter={handleHoverIn}
        onPointerLeave={handleHoverOut}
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
          <PressablePrimitive
            ariaBusy={isLoading ? true : undefined}
            ariaDescribedBy={showTooltip ? tooltipId : undefined}
            ariaDisabled={ariaDisabled ? true : undefined}
            ariaLabel={props.ariaLabel}
            ariaPressed={props.active !== undefined ? isActive : undefined}
            disabled={nativeDisabled}
            hitSlop={hitSlop}
            id={props.id}
            onBlur={handleBlur}
            onFocus={handleFocus}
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
              alignItems: "center",
              justifyContent: "center",
            }}
            suppressDefaultFocusRing
            testId={props.testId}
            type={props.type ?? "button"}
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
                  alignItems: "center",
                  justifyContent: "center",
                  transform: isActive && !reducedMotion ? "scale(1.06)" : "scale(1)",
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
              >
                {renderedIcon}
              </TextPrimitive>
            </SurfaceFrame>
          </PressablePrimitive>
        </MotionView>
      </Box>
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
