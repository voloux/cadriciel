import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ComponentTokenOverrideResolver,
  FirstLineStyleResolver,
  FontWeightStyleResolver,
} from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { RadioOptionItemProps } from "../types/radio_option_item_props.js";

export function RadioOptionItem(itemProps: RadioOptionItemProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const {
    option,
    isSelected,
    isItemDisabled,
    isTabTarget,
    isHovered,
    isPressed,
    isFocused,
    variant,
    tone,
    itemTestId,
    reducedMotion,
    focusRingShadow,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
    onKeyDown,
    onPress,
    onPressIn,
    onPressOut,
    setItemRef,
  } = itemProps;

  const pressMotion = usePressMotion({
    pressed: isPressed,
    hovered: isHovered,
    disabled: isItemDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: variant === "card" ? 1 : 0,
    reducedMotion,
  });

  let itemSurfaceState: SurfaceInteractionState = "rest";
  if (isItemDisabled) {
    itemSurfaceState = "disabled";
  } else if (isPressed) {
    itemSurfaceState = "press";
  } else if (isSelected) {
    itemSurfaceState = "selected";
  } else if (isHovered) {
    itemSurfaceState = "hover";
  }

  const radioSize = TextScaleResolver.resolve(tokens, 20);
  const cardPadding = tokens.spacing["3"] ?? 12;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const radioDot = (
    <MotionView
      opacity={variant === "card" ? 1 : pressMotion.opacity}
      scale={variant === "card" ? 1 : pressMotion.scale}
      style={{
        display: "inline-flex",
        flexShrink: 0,
        ...FirstLineStyleResolver.resolveShape(tokens.typography.md.lineHeight, radioSize),
      }}
      tier="micro"
    >
      <SurfaceFrame
        as="span"
        emphasis={isSelected ? "solid" : "outline"}
        focused={variant !== "card" && isFocused}
        radius={tokens.radii.full}
        state={itemSurfaceState}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: radioSize,
          height: radioSize,
          boxSizing: "border-box",
          borderWidth: BorderStyleResolver.capFrameWidth(tokens, radioSize),
          borderColor: isSelected
            ? undefined
            : BorderStyleResolver.resolveControlColor(tokens, schemeTokens, "step7"),
          // The whole option is already faded when disabled.
          opacity: 1,
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        suppressTransform
        tier={isSelected ? "raised" : "recessed"}
        tone={isSelected ? tone : "neutral"}
      >
        <MotionView
          opacity={isSelected ? 1 : 0}
          scale={isSelected ? 1 : 0}
          style={{
            width: TextScaleResolver.resolve(tokens, 8),
            height: TextScaleResolver.resolve(tokens, 8),
            borderRadius: tokens.radii.full,
            backgroundColor: schemeTokens.ramps[tone].onSolid,
          }}
          tier="micro"
        />
      </SurfaceFrame>
    </MotionView>
  );

  const labelContent = (
    <Box
      as="span"
      style={{
        display: "flex",
        flexDirection: "column",
        flexShrink: 1,
        gap: tokens.spacing["0.5"] ?? 2,
        ...FirstLineStyleResolver.resolveText(tokens.typography.md.lineHeight, radioSize),
      }}
    >
      <TextPrimitive
        as="span"
        style={{
          fontFamily,
          fontSize: tokens.typography.md.fontSize,
          lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
          fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
          color: schemeTokens.foreground,
        }}
      >
        {option.label}
      </TextPrimitive>
      {option.description !== undefined ? (
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            color: schemeTokens.foregroundMuted,
          }}
        >
          {option.description}
        </TextPrimitive>
      ) : null}
    </Box>
  );

  const pressable = (
    <PressablePrimitive
      ariaChecked={isSelected}
      disabled={isItemDisabled}
      onBlur={onBlur}
      onFocus={onFocus}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}
      onKeyDown={onKeyDown}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      ref={setItemRef}
      role="radio"
      style={{
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "flex-start",
        gap: tokens.spacing["2.5"] ?? 10,
        padding: variant === "card" ? cardPadding : 0,
        margin: 0,
        borderWidth: 0,
        borderRadius:
          variant === "card"
            ? ComponentTokenOverrideResolver.resolvePartRadius(tokens, "cardRadius", "md")
            : tokens.radii.sm,
        backgroundColor: "transparent",
        boxShadow: isFocused && variant !== "card" ? focusRingShadow : undefined,
        outline: "none",
        textAlign: "start",
        cursor: isItemDisabled ? "not-allowed" : "pointer",
        // In a card, the card surface fades the whole option.
        opacity: isItemDisabled && variant !== "card" ? config.interaction.disabledOpacity : 1,
        width: variant === "card" ? "100%" : undefined,
        boxSizing: "border-box",
      }}
      suppressDefaultFocusRing
      tabIndex={isTabTarget ? 0 : -1}
      testId={itemTestId}
      type="button"
    >
      {radioDot}
      {labelContent}
    </PressablePrimitive>
  );

  if (variant === "card") {
    return (
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        <SurfaceFrame
          emphasis={isSelected ? "soft" : config.defaults.input.emphasis}
          focused={isFocused}
          padding={0}
          radius={ComponentTokenOverrideResolver.resolvePartRadius(tokens, "cardRadius", "md")}
          state={itemSurfaceState}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
          }}
          tier="raised"
          tone={isSelected ? tone : "neutral"}
        >
          {pressable}
        </SurfaceFrame>
      </MotionView>
    );
  }

  return pressable;
}
