import { useCallback, useId, useMemo, useState } from "react";

import { resolveLogicalDirection } from "@voloux/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { resolveSwitchMetrics } from "../styles/resolve-switch-metrics.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { SwitchProps } from "../types/switch-props.js";

function deriveSwitchSurfaceState(
  disabled: boolean,
  loading: boolean,
  activePress: boolean,
  focused: boolean,
  checked: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (loading) {
    return "loading";
  }
  if (activePress) {
    return "press";
  }
  if (focused) {
    return "focus";
  }
  if (checked) {
    return "selected";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function Switch(props: SwitchProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const generatedDescriptionId = useId();
  const [uncontrolledChecked, setUncontrolledChecked] = useState(props.defaultChecked === true);
  const [hovered, setHovered] = useState(false);
  const [activePress, setActivePress] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isControlled = props.checked !== undefined;
  const isChecked = props.checked ?? uncontrolledChecked;
  const isDisabled = props.disabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";

  const metrics = useMemo(() => resolveSwitchMetrics(tokens, size), [tokens, size]);
  const pressMotion = usePressMotion({
    pressed: activePress,
    hovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const surfaceState = deriveSwitchSurfaceState(
    isDisabled,
    isLoading,
    activePress,
    focused,
    isChecked,
    hovered,
  );

  const { onCheckedChange } = props;

  const handlePress = useCallback((): void => {
    if (isEffectivelyDisabled) {
      return;
    }
    const next = !isChecked;
    if (!isControlled) {
      setUncontrolledChecked(next);
    }
    haptics.trigger("impactLight");
    if (onCheckedChange !== undefined) {
      onCheckedChange(next);
    }
  }, [isEffectivelyDisabled, isChecked, isControlled, haptics, onCheckedChange]);

  const handlePressIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      setActivePress(true);
    }
  }, [isEffectivelyDisabled]);

  const handlePressOut = useCallback((): void => {
    setActivePress(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isEffectivelyDisabled) {
      setHovered(true);
    }
  }, [isEffectivelyDisabled]);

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

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: props.description !== undefined ? "flex-start" : "center",
      gap: tokens.spacing["2.5"] ?? 10,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      textAlign: "start",
      opacity: isDisabled ? 0.55 : 1,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.description, props.style, tokens.spacing, isDisabled]);

  const descriptionId =
    props.ariaDescribedBy ?? (props.description !== undefined ? generatedDescriptionId : undefined);
  const resolvedDir = config.layout.direction === "rtl" ? "rtl" : "ltr";
  const translateSign = resolveLogicalDirection("end", resolvedDir) === "left" ? -1 : 1;
  const thumbTranslateX = isChecked ? metrics.translateDistance * translateSign : 0;

  return (
    <PressablePrimitive
      ariaChecked={isChecked}
      ariaDescribedBy={descriptionId}
      ariaLabel={props.ariaLabel}
      disabled={isEffectivelyDisabled}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={props.ref}
      role="switch"
      style={rootStyle}
      testId={props.testId}
      type="button"
    >
      <SurfaceFrame
        as="span"
        emphasis={isChecked ? "solid" : "soft"}
        padding={metrics.trackPadding}
        radius={tokens.radii.full}
        state={surfaceState}
        style={{
          display: "inline-flex",
          alignItems: "center",
          width: metrics.trackWidth,
          height: metrics.trackHeight,
          boxSizing: "border-box",
          flexShrink: 0,
          marginTop: props.description !== undefined ? 2 : 0,
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
        }}
        suppressTransform
        tier={isChecked ? "raised" : "recessed"}
        tone={isChecked ? tone : "neutral"}
      >
        <MotionView
          scale={pressMotion.scale}
          scaleX={activePress && !isEffectivelyDisabled && !reducedMotion ? 1.18 : 1}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: metrics.thumbSize,
            height: metrics.thumbSize,
            borderRadius: tokens.radii.full,
            backgroundColor: isChecked
              ? schemeTokens.ramps[tone].onSolid
              : schemeTokens.ramps.neutral.step1,
            boxShadow: `0 1px 2px ${schemeTokens.scrim}`,
            transformOrigin: isChecked ? "right center" : "left center",
          }}
          tier="micro"
          translateX={thumbTranslateX}
        >
          {isLoading ? (
            <Box
              ariaHidden
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
              }}
            >
              <StructuralIcon
                color={isChecked ? schemeTokens.ramps[tone].step9 : schemeTokens.foregroundMuted}
                name="refresh"
                size={metrics.iconSize}
              />
            </Box>
          ) : null}
        </MotionView>
      </SurfaceFrame>

      {props.label !== undefined || props.description !== undefined ? (
        <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}>
          {props.label !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: metrics.fontSize,
                lineHeight: `${metrics.lineHeight}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: schemeTokens.foreground,
              }}
            >
              {props.label}
            </TextPrimitive>
          ) : null}
          {props.description !== undefined ? (
            <TextPrimitive
              as="span"
              id={generatedDescriptionId}
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.description}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
    </PressablePrimitive>
  );
}
