import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import {
  BoxStyleResolver,
  ControlLabelStyleResolver,
  FontWeightStyleResolver,
  IconSlot,
  PillRadiusResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { ChipController } from "../controllers/chip_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChipProps } from "../types/chip_props.js";
import type { ChipState } from "../types/chip_state.js";

export function Chip(props: ChipProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const variant = props.variant ?? "filter";
  const selected = props.selected === true;
  const disabled = props.disabled === true;
  const isAccessibleDisabled = props.accessibleDisabled === true;
  const tone = props.tone ?? (selected ? "brand" : "neutral");
  const emphasis = selected ? "soft" : "outline";
  const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
    config.interaction.focusRing,
    schemeTokens,
  );

  const [state, controller] = useMvcController<ChipState, ChipController>(
    () => new ChipController(disabled),
    (instance) => {
      instance.syncDisabled(disabled);
    },
  );

  const { hovered, pressed, focused, removeHovered, removeFocused } = state;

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
      if (ChipController.shouldRemoveOnKey(event.key)) {
        event.preventDefault();
        onRemove();
      }
    },
    [disabled, onRemove],
  );

  const hasLeading = selected || props.leadingIcon !== undefined;
  const hasTrailingRemove = onRemove !== undefined;
  const isStatusOnly = variant === "status" && onPress === undefined && onRemove === undefined;
  const labelGap = tokens.spacing["1.5"] ?? 6;
  const labelPadding = tokens.spacing["2.5"] ?? 10;
  const labelPaddingStart = hasLeading ? (tokens.spacing["2"] ?? 8) : labelPadding;
  const radius = PillRadiusResolver.resolveChip(tokens);

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: isStatusOnly ? "center" : "stretch",
      gap: isStatusOnly ? labelGap : 0,
      ...ControlLabelStyleResolver.CONTROL,
      height: tokens.controlHeights.sm,
      ...(isStatusOnly
        ? { paddingInlineStart: labelPaddingStart, paddingInlineEnd: labelPadding }
        : {}),
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      opacity: disabled ? config.interaction.disabledOpacity : pressMotion.opacity,
      transform: !isMotionReduced
        ? `translateY(${String(pressMotion.translateY)}px) scale(${String(pressMotion.scale)})`
        : undefined,
      transition: !isMotionReduced
        ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
        : undefined,
    };
    // A chip that only shows a status is a single box.
    return {
      ...base,
      ...(isStatusOnly ? box.outer : box.fill),
      ...box.surface,
      boxShadow: SurfaceEffectsResolver.layerFocusRing(
        focused ? focusRingShadow : undefined,
        box.surface.boxShadow,
      ),
    };
  }, [
    tokens.controlHeights.sm,
    tokens.typography.xs.fontSize,
    tokens.typography.xs.lineHeight,
    isStatusOnly,
    labelGap,
    labelPadding,
    labelPaddingStart,
    disabled,
    config.interaction.disabledOpacity,
    config.typography.fontFamily,
    config.typography.roles.ui,
    config.typography.weights.medium,
    pressMotion.opacity,
    pressMotion.translateY,
    pressMotion.scale,
    focused,
    focusRingShadow,
    isMotionReduced,
    box,
  ]);

  const leadingSlot = useMemo(() => {
    if (selected) {
      return (
        <Box
          ariaHidden
          as="span"
          style={{
            ...ControlLabelStyleResolver.ICON,
            animation: !isMotionReduced
              ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
          }}
          testId={props.testId !== undefined ? `${props.testId}-check` : undefined}
        >
          <Icon name="check-lg" size="sm" />
        </Box>
      );
    }
    if (props.leadingIcon !== undefined) {
      return (
        <Box ariaHidden as="span" style={ControlLabelStyleResolver.ICON}>
          <IconSlot icon={props.leadingIcon} size="sm" />
        </Box>
      );
    }
    return null;
  }, [selected, isMotionReduced, props.testId, props.leadingIcon]);

  if (isStatusOnly) {
    return (
      <SurfaceFrame
        as="span"
        distinct
        emphasis={emphasis}
        id={props.id}
        radius={radius}
        role="status"
        state={disabled ? "disabled" : "rest"}
        style={frameStyle}
        testID={props.testId}
        tier="base"
        tone={tone}
      >
        {props.leadingIcon !== undefined ? (
          <Box ariaHidden as="span" style={ControlLabelStyleResolver.ICON}>
            <IconSlot icon={props.leadingIcon} size="sm" />
          </Box>
        ) : null}
        <TextPrimitive as="span" numberOfLines={1} style={UiLabelStyleResolver.resolve(config)}>
          {props.label}
        </TextPrimitive>
      </SurfaceFrame>
    );
  }

  const surfaceState = controller.resolveSurfaceState();

  return (
    <Box
      id={props.id}
      style={{
        display: "inline-flex",
        alignItems: "center",
        ...ControlLabelStyleResolver.CONTROL,
        ...box.outer,
      }}
      testId={props.testId}
    >
      <SurfaceFrame
        as="span"
        distinct
        emphasis={emphasis}
        radius={radius}
        state={surfaceState}
        style={frameStyle}
        suppressTransform
        tier="base"
        tone={tone}
      >
        <PressablePrimitive
          accessibleDisabled={disabled && isAccessibleDisabled}
          ariaLabel={props.ariaLabel ?? props.label}
          ariaPressed={variant === "filter" || variant === "choice" ? selected : undefined}
          disabled={disabled && !isAccessibleDisabled}
          onBlur={() => {
            controller.handleBlur();
          }}
          onFocus={() => {
            controller.handleFocus(focusModality.shouldShowFocusRing());
          }}
          onHoverIn={() => {
            controller.handleHoverIn();
          }}
          onHoverOut={() => {
            controller.handleHoverOut();
          }}
          onKeyDown={handleKeyDown}
          onPress={handlePress}
          onPressIn={() => {
            controller.handlePressIn();
          }}
          onPressOut={() => {
            controller.handlePressOut();
          }}
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            ...ControlLabelStyleResolver.WRAPPER,
            gap: labelGap,
            // The label fills the chip up to its edges, so the whole chip can be pressed.
            paddingBlock: 0,
            paddingInlineStart: labelPaddingStart,
            paddingInlineEnd: hasTrailingRemove ? (tokens.spacing["1"] ?? 4) : labelPadding,
            borderRadius: radius,
            borderWidth: 0,
            outlineStyle: "none",
            backgroundColor: "transparent",
            color: "inherit",
            fontSize: tokens.typography.xs.fontSize,
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
          }}
          testId={props.testId !== undefined ? `${props.testId}-trigger` : undefined}
          type="button"
        >
          {leadingSlot}
          <TextPrimitive as="span" numberOfLines={1} style={UiLabelStyleResolver.resolve(config)}>
            {props.label}
          </TextPrimitive>
        </PressablePrimitive>
        {onRemove !== undefined ? (
          <PressablePrimitive
            accessibleDisabled={disabled && isAccessibleDisabled}
            ariaLabel={
              props.removeAriaLabel ?? formatMessage(messages.removeItem, { label: props.label })
            }
            disabled={disabled && !isAccessibleDisabled}
            expandHitTarget="end"
            onBlur={() => {
              controller.handleRemoveBlur();
            }}
            onFocus={() => {
              controller.handleRemoveFocus(focusModality.shouldShowFocusRing());
            }}
            onHoverIn={() => {
              controller.handleRemoveHoverIn();
            }}
            onHoverOut={() => {
              controller.handleRemoveHoverOut();
            }}
            onPress={handleRemove}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              alignSelf: "center",
              flexShrink: 0,
              width: TextScaleResolver.resolveRoom(tokens, 20),
              height: TextScaleResolver.resolveRoom(tokens, 20),
              marginInlineEnd: 5,
              padding: 0,
              borderRadius: radius === 0 ? 0 : tokens.radii.full,
              borderWidth: 0,
              outlineStyle: "none",
              backgroundColor:
                removeHovered || removeFocused
                  ? TonalFillResolver.resolve(schemeTokens, "medium", tone)
                  : "transparent",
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
            <Icon name="x-lg" size={TextScaleResolver.resolve(tokens, 10)} />
          </PressablePrimitive>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
