import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover/index.js";
import { usePressRipple } from "../../../hooks/use-press-ripple/index.js";
import { ComponentTokenOverrideResolver } from "../../../shared/index.js";
import { ButtonGroupContext } from "../../button-group/index.js";
import { ButtonMetricsStyleResolver, ButtonTextStyleResolver } from "../../button/index.js";
import { ToggleButtonController } from "../controllers/toggle_button_controller.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ToggleButtonProps } from "../types/toggle_button_props.js";

export function ToggleButton(props: ToggleButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const group = useContext(ButtonGroupContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const buttonNodeRef = useRef<unknown>(null);

  const isControlled = props.pressed !== undefined;
  const isDisabled = props.disabled === true || group?.disabled === true;
  const isAccessibleDisabled = props.accessibleDisabled === true;
  const isAttached = group?.attached === true;

  const [interactionState, controller] = useMvcController<InteractionState, ToggleButtonController>(
    () =>
      new ToggleButtonController({
        disabled: isDisabled,
        selected: props.pressed ?? props.defaultPressed === true,
      }),
    (instance) => {
      instance.syncExternal(isDisabled, props.pressed);
    },
  );

  const isPressed = props.pressed ?? interactionState.selected;
  const { hovered, pressed: activePress } = interactionState;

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

  const resolvedShape = props.shape ?? config.defaults.button.shape;
  const metrics = useMemo(
    () =>
      ButtonMetricsStyleResolver.resolve({
        tokens,
        size,
        baseSize: config.typography.baseSize,
        shape: resolvedShape,
      }),
    [tokens, size, config.typography.baseSize, resolvedShape],
  );
  const textStyle = useMemo(
    () => ButtonTextStyleResolver.resolve({ config, baseLetterSpacingEm: metrics.letterSpacing }),
    [config, metrics.letterSpacing],
  );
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

  const surfaceState = controller.resolveSurfaceState();

  const { onPressedChange } = props;

  const handlePress = useCallback((): void => {
    const next = controller.toggle(isControlled);
    if (next === null) {
      return;
    }
    haptics.trigger("selection");
    if (onPressedChange !== undefined) {
      onPressedChange(next);
    }
  }, [controller, isControlled, haptics, onPressedChange]);

  const handlePressIn = useCallback((): void => {
    controller.handlePressIn();
  }, [controller]);

  const handlePressOut = useCallback((): void => {
    controller.handlePressOut();
  }, [controller]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
    magnetic.onPointerLeave();
  }, [controller, magnetic]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
  }, [controller]);

  const hasLabel = props.children !== undefined;
  const hasLeadingIcon = props.leadingIcon !== undefined;
  const hasTrailingIcon = props.trailingIcon !== undefined;

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const opticalPull =
      config.geometry.opticalIconPadding && hasLabel
        ? Math.min(4, Math.max(2, Math.round(metrics.paddingInline * 0.2)))
        : 0;
    const paddingInlineStart = hasLeadingIcon
      ? Math.max(4, metrics.paddingInline - opticalPull)
      : metrics.paddingInline;
    const paddingInlineEnd = hasTrailingIcon
      ? Math.max(4, metrics.paddingInline - opticalPull)
      : metrics.paddingInline;
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: metrics.height,
      paddingInlineStart,
      paddingInlineEnd,
      gap: metrics.gap,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${String(metrics.lineHeight)}px`,
      fontWeight: textStyle.fontWeight,
      whiteSpace: "nowrap",
      ...(emphasis !== "ghost" &&
      emphasis !== "outline" &&
      ComponentTokenOverrideResolver.resolveColorToken(config.defaults.tokens.buttonBg) !==
        undefined
        ? {
            backgroundColor: ComponentTokenOverrideResolver.resolveColorToken(
              config.defaults.tokens.buttonBg,
            ),
          }
        : {}),
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    config.defaults.tokens.buttonBg,
    config.geometry.opticalIconPadding,
    emphasis,
    hasLabel,
    hasLeadingIcon,
    hasTrailingIcon,
    metrics,
    config.typography.fontFamily,
    config.typography.roles.ui,
    textStyle.fontWeight,
    props.style,
  ]);

  let resolvedRadius = metrics.radius;
  if (isAttached) {
    resolvedRadius = 0;
  } else if (props.shape === undefined) {
    resolvedRadius = ComponentTokenOverrideResolver.parseRadiusToken(
      config.defaults.tokens.buttonRadius,
      metrics.radius,
    );
  }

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
          accessibleDisabled={isDisabled && isAccessibleDisabled}
          ariaLabel={props.ariaLabel}
          ariaPressed={props.ariaPressed ?? isPressed}
          disabled={isDisabled && !isAccessibleDisabled}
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
            radius={resolvedRadius}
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
                    lineHeight: `${String(metrics.lineHeight)}px`,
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
