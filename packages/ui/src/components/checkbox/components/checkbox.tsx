import { useCallback, useId, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, Icon, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CheckboxProps } from "../types/checkbox-props.js";

const INDICATOR_SIZE_BY_SIZE: Readonly<Record<"sm" | "md" | "lg", number>> = {
  sm: 16,
  md: 20,
  lg: 24,
};

const ICON_SIZE_BY_SIZE: Readonly<Record<"sm" | "md" | "lg", number>> = { sm: 11, md: 14, lg: 16 };

function deriveCheckboxSurfaceState(
  disabled: boolean,
  activePress: boolean,
  selected: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (activePress) {
    return "press";
  }
  if (selected) {
    return "selected";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function Checkbox(props: CheckboxProps): ReactElement {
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
  const isIndeterminate = props.indeterminate === true;
  const isDisabled = props.disabled === true;
  const isFilled = isChecked || isIndeterminate;
  const tone = props.tone ?? "brand";
  const size = props.size ?? "md";

  const indicatorSize = INDICATOR_SIZE_BY_SIZE[size];
  const iconSize = ICON_SIZE_BY_SIZE[size];
  const typo = tokens.typography[size];

  const pressMotion = usePressMotion({
    pressed: activePress,
    hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const surfaceState = deriveCheckboxSurfaceState(isDisabled, activePress, isFilled, hovered);

  const { onCheckedChange } = props;

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    const next = isIndeterminate ? true : !isChecked;
    if (!isControlled) {
      setUncontrolledChecked(next);
    }
    haptics.trigger("selection");
    if (onCheckedChange !== undefined) {
      onCheckedChange(next);
    }
  }, [isDisabled, isIndeterminate, isChecked, isControlled, haptics, onCheckedChange]);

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
  const ariaChecked: boolean | "mixed" = isIndeterminate ? "mixed" : isChecked;
  const indicatorRadius = Math.min(tokens.radii.xs, Math.round(indicatorSize * 0.25));

  return (
    <PressablePrimitive
      ariaChecked={ariaChecked}
      ariaDescribedBy={descriptionId}
      ariaLabel={props.ariaLabel}
      disabled={isDisabled}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={props.ref}
      role="checkbox"
      style={rootStyle}
      suppressDefaultFocusRing
      testId={props.testId}
      type="button"
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{
          display: "inline-flex",
          flexShrink: 0,
          marginTop: props.description !== undefined ? 2 : 0,
        }}
        tier="micro"
      >
        <SurfaceFrame
          as="span"
          emphasis={isFilled ? "solid" : "outline"}
          focused={focused}
          radius={indicatorRadius}
          state={surfaceState}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: indicatorSize,
            height: indicatorSize,
            boxSizing: "border-box",
            borderColor: isFilled ? undefined : schemeTokens.ramps.neutral.step7,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            animation:
              isFilled && !reducedMotion
                ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : undefined,
          }}
          suppressTransform
          tier={isFilled ? "raised" : "recessed"}
          tone={isFilled ? tone : "neutral"}
        >
          {isIndeterminate ? (
            <Icon color={schemeTokens.ramps[tone].onSolid} name="dash-lg" size={iconSize} />
          ) : null}
          {!isIndeterminate && isChecked ? (
            <VectorCanvas
              ariaHidden
              height={iconSize}
              paths={[
                {
                  d: "M4 12.5 L9.5 18 L20 6.5",
                  fill: "none",
                  stroke: schemeTokens.ramps[tone].onSolid,
                  strokeWidth: config.icons.strokeWidth,
                  strokeLinecap: config.icons.lineCap,
                  strokeLinejoin: config.icons.lineCap === "square" ? "miter" : "round",
                  strokeDasharray: 32,
                  strokeDashoffset: reducedMotion ? 0 : undefined,
                  animation: reducedMotion
                    ? undefined
                    : "vx-check-draw var(--vx-motion-duration-base) var(--vx-motion-ease-enter) forwards",
                },
              ]}
              viewBox="0 0 24 24"
              width={iconSize}
            />
          ) : null}
        </SurfaceFrame>
      </MotionView>

      {props.label !== undefined || props.description !== undefined ? (
        <Box
          as="span"
          style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["0.5"] ?? 2 }}
        >
          {props.label !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: typo.fontSize,
                lineHeight: `${typo.lineHeight}px`,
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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
