import { MotionView, usePressMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import {
  FontWeightStyleResolver,
  IconSlot,
  NoJitterLabel,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { ReactElement } from "react";

import type { SegmentButtonProps } from "../types/segment_button_props.js";

export function SegmentButton(btnProps: SegmentButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const {
    option,
    isSelected,
    isItemDisabled,
    isFaded,
    isTabTarget,
    isHovered,
    isPressed,
    isFocused,
    itemHeight,
    paddingInline,
    pill,
    innerRadius,
    itemBg,
    textColor,
    focusRingShadow,
    fontSize,
    lineHeight,
    longestWord,
    reducedMotion,
    testId,
    onBlur,
    onFocus,
    onHoverIn,
    onHoverOut,
    onKeyDown,
    onPress,
    onPressIn,
    onPressOut,
    setItemRef,
  } = btnProps;

  const pressMotion = usePressMotion({
    pressed: isPressed,
    hovered: isHovered,
    disabled: isItemDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  // Room for more than its own label would push the label away from its icon.
  const reserveLabel =
    typeof option.label === "string" && option.icon === undefined
      ? `${option.label}\n${longestWord}`
      : undefined;

  // Most of the room beside the label gives way before the label itself has to.
  const edgePadding = Math.min(paddingInline, tokens.spacing["1"] ?? 4);
  const spacer =
    paddingInline > edgePadding ? (
      <Box
        ariaHidden
        as="span"
        style={{ width: paddingInline - edgePadding, minWidth: 0, flexShrink: 1_000_000 }}
      />
    ) : null;

  return (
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
        position: "relative",
        zIndex: 1,
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        minHeight: itemHeight,
        paddingInline: edgePadding,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
        borderWidth: 0,
        borderRadius: innerRadius,
        backgroundColor: itemBg,
        boxShadow: isFocused ? focusRingShadow : undefined,
        outline: "none",
        color: textColor,
        cursor: isItemDisabled ? "not-allowed" : "pointer",
        opacity: isFaded ? config.interaction.disabledOpacity : 1,
        textAlign: "center",
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      }}
      tabIndex={isTabTarget ? 0 : -1}
      testId={testId}
      type="button"
    >
      {pill}
      {spacer}
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{
          position: "relative",
          display: "inline-flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: tokens.spacing["1.5"] ?? 6,
          minWidth: 0,
          maxWidth: "100%",
        }}
        tier="micro"
      >
        {option.icon !== undefined ? (
          <Box
            ariaHidden
            as="span"
            style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}
          >
            <IconSlot icon={option.icon} size="sm" />
          </Box>
        ) : null}
        {config.typography.preventWeightShift ? (
          <NoJitterLabel
            active={isSelected}
            label={option.label}
            reserveLabel={reserveLabel}
            reserveWeight={FontWeightStyleResolver.resolve(config.typography.weights.semibold)}
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize,
              lineHeight: `${String(lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(
                isSelected ? config.typography.weights.semibold : config.typography.weights.medium,
              ),
              color: textColor,
              ...UiLabelStyleResolver.resolve(config),
            }}
            numberOfLines={2}
          />
        ) : (
          <TextPrimitive
            as="span"
            numberOfLines={2}
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize,
              lineHeight: `${String(lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(
                isSelected ? config.typography.weights.semibold : config.typography.weights.medium,
              ),
              color: textColor,
              ...UiLabelStyleResolver.resolve(config),
            }}
          >
            {option.label}
          </TextPrimitive>
        )}
      </MotionView>
      {spacer}
    </PressablePrimitive>
  );
}
