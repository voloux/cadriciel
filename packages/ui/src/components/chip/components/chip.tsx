import { useCallback, useMemo, useState } from "react";

import { usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChipProps } from "../types/chip-props.js";

export function Chip(props: ChipProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [removeHovered, setRemoveHovered] = useState(false);
  const [removeFocused, setRemoveFocused] = useState(false);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const variant = props.variant ?? "filter";
  const selected = props.selected === true;
  const disabled = props.disabled === true;
  const tone = props.tone ?? (selected ? "brand" : "neutral");
  const emphasis = selected ? "soft" : "outline";
  const ramp = schemeTokens.ramps[tone];
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion: isMotionReduced,
  });

  const { onPress, onRemove } = props;

  const handlePress = useCallback((): void => {
    if (disabled) {
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [disabled, onPress]);

  const handleRemove = useCallback((): void => {
    if (disabled) {
      return;
    }
    if (onRemove !== undefined) {
      onRemove();
    }
  }, [disabled, onRemove]);

  const handleKeyDown = useCallback(
    (event: { readonly key: string; readonly preventDefault: () => void }): void => {
      if (disabled || onRemove === undefined) {
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        onRemove();
      }
    },
    [disabled, onRemove],
  );

  const hasLeading = selected || props.leadingIcon !== undefined;
  const hasTrailingRemove = onRemove !== undefined;

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: tokens.controlHeights.sm,
      paddingInlineStart: hasLeading ? 8 : 10,
      paddingInlineEnd: hasTrailingRemove ? 6 : 10,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      fontWeight: resolveFontWeight(config.typography.weights.medium),
      opacity: pressMotion.opacity,
      boxShadow: focused ? focusRingShadow : undefined,
      transform: !isMotionReduced
        ? `translateY(${String(pressMotion.translateY)}px) scale(${String(pressMotion.scale)})`
        : undefined,
      transition: !isMotionReduced
        ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
        : undefined,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    tokens.controlHeights.sm,
    tokens.typography.xs.fontSize,
    tokens.typography.xs.lineHeight,
    hasLeading,
    hasTrailingRemove,
    config.typography.fontFamily,
    config.typography.roles.ui,
    config.typography.weights.medium,
    pressMotion.opacity,
    pressMotion.translateY,
    pressMotion.scale,
    focused,
    focusRingShadow,
    isMotionReduced,
    props.style,
  ]);

  const leadingSlot = useMemo(() => {
    if (selected) {
      return (
        <Box
          ariaHidden
          as="span"
          style={{
            display: "inline-flex",
            alignItems: "center",
            animation: !isMotionReduced
              ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-check` : undefined}
        >
          <Icon name="check-lg" size={14} />
        </Box>
      );
    }
    if (props.leadingIcon !== undefined) {
      return (
        <Box ariaHidden as="span" style={{ display: "inline-flex", alignItems: "center" }}>
          {props.leadingIcon}
        </Box>
      );
    }
    return null;
  }, [selected, isMotionReduced, props.testId, props.leadingIcon]);

  const isStatusOnly = variant === "status" && onPress === undefined && onRemove === undefined;

  if (isStatusOnly) {
    return (
      <SurfaceFrame
        as="span"
        emphasis={emphasis}
        id={props.id}
        radius={tokens.radii.full}
        role="status"
        state={disabled ? "disabled" : "rest"}
        style={frameStyle}
        testID={props.testId}
        tier="base"
        tone={tone}
      >
        {props.leadingIcon !== undefined ? (
          <Box ariaHidden as="span" style={{ display: "inline-flex", alignItems: "center" }}>
            {props.leadingIcon}
          </Box>
        ) : null}
        <TextPrimitive as="span">{props.label}</TextPrimitive>
      </SurfaceFrame>
    );
  }

  let surfaceState: "disabled" | "hover" | "press" | "rest" = "rest";
  if (disabled) {
    surfaceState = "disabled";
  } else if (pressed) {
    surfaceState = "press";
  } else if (hovered) {
    surfaceState = "hover";
  }

  return (
    <Box
      id={props.id}
      style={{ display: "inline-flex", alignItems: "center" }}
      testId={props.testId}
    >
      <SurfaceFrame
        as="span"
        emphasis={emphasis}
        radius={tokens.radii.full}
        state={surfaceState}
        style={frameStyle}
        suppressTransform
        tier="base"
        tone={tone}
      >
        <PressablePrimitive
          ariaLabel={props.ariaLabel ?? props.label}
          ariaPressed={variant === "filter" || variant === "choice" ? selected : undefined}
          disabled={disabled}
          onBlur={() => {
            setFocused(false);
          }}
          onFocus={() => {
            if (!disabled) {
              setFocused(focusModality.shouldShowFocusRing());
            }
          }}
          onHoverIn={() => {
            if (!disabled) {
              setHovered(true);
            }
          }}
          onHoverOut={() => {
            setHovered(false);
            setPressed(false);
          }}
          onKeyDown={handleKeyDown}
          onPress={handlePress}
          onPressIn={() => {
            if (!disabled) {
              setPressed(true);
            }
          }}
          onPressOut={() => {
            setPressed(false);
          }}
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            padding: 0,
            borderWidth: 0,
            outlineStyle: "none",
            backgroundColor: "transparent",
            color: "inherit",
            fontSize: tokens.typography.xs.fontSize,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
          }}
          testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          type="button"
        >
          {leadingSlot}
          <TextPrimitive as="span">{props.label}</TextPrimitive>
        </PressablePrimitive>
        {onRemove !== undefined ? (
          <PressablePrimitive
            ariaLabel={props.removeAriaLabel ?? `Remove ${props.label}`}
            disabled={disabled}
            onBlur={() => {
              setRemoveFocused(false);
            }}
            onFocus={() => {
              if (!disabled) {
                setRemoveFocused(focusModality.shouldShowFocusRing());
              }
            }}
            onHoverIn={() => {
              if (!disabled) {
                setRemoveHovered(true);
              }
            }}
            onHoverOut={() => {
              setRemoveHovered(false);
            }}
            onPress={handleRemove}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 18,
              height: 18,
              padding: 0,
              borderRadius: tokens.radii.full,
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor: removeHovered || removeFocused ? ramp.step4 : "transparent",
              boxShadow: removeFocused ? focusRingShadow : undefined,
              color: "inherit",
              transform: removeHovered && !isMotionReduced ? "scale(1.04)" : "scale(1)",
              transition: !isMotionReduced
                ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
                : undefined,
            }}
            testId={props.testId !== undefined ? `${props.testId}-remove` : undefined}
            type="button"
          >
            <Icon name="x-lg" size={12} />
          </PressablePrimitive>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
