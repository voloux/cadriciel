import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useLiveAnnouncer,
  useVolouxConfig,
  useVolouxContext,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover/index.js";
import { usePressRipple } from "../../../hooks/use-press-ripple/index.js";
import {
  BoxStyleResolver,
  ButtonFillResolver,
  ControlLabelStyleResolver,
  IconSlot,
} from "../../../shared/index.js";
import { ButtonGroupContext, ButtonGroupItemStyleResolver } from "../../button-group/index.js";
import { ButtonController } from "../controllers/button_controller.js";
import { ButtonMetricsStyleResolver } from "../styles/button_metrics_style_resolver.js";
import { ButtonTextStyleResolver } from "../styles/button_text_style_resolver.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ButtonProps } from "../types/button_props.js";

export function Button(props: ButtonProps): ReactElement {
  const config = useVolouxConfig();
  const { tokens, activeTokens } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const { announce } = useLiveAnnouncer();
  const group = useContext(ButtonGroupContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const emphasis = props.emphasis ?? group?.emphasis ?? config.defaults.button.emphasis;
  const defaultTone =
    emphasis === "soft" || emphasis === "outline" || emphasis === "ghost" ? "neutral" : "brand";
  const resolvedTone =
    props.success === true ? "success" : (props.tone ?? group?.tone ?? defaultTone);
  const hasExplicitTone =
    props.success === true || props.tone !== undefined || group?.tone !== undefined;
  const size = props.size ?? group?.size ?? "md";
  const isDisabled =
    props.disabled === true || props.accessibleDisabled === true || group?.disabled === true;
  const isLoading = props.loading === true;
  const isFocusableWhenDisabled =
    props.accessibleDisabled === true || props.focusableWhenDisabled === true;
  const isEffectivelyDisabled = isDisabled || isLoading;

  const prevLoadingRef = useRef(isLoading);
  useEffect(() => {
    if (!prevLoadingRef.current && isLoading) {
      announce(messages.loading, "polite");
    }
    prevLoadingRef.current = isLoading;
  }, [announce, isLoading, messages.loading]);

  const [interactionState, controller] = useMvcController<InteractionState, ButtonController>(
    () => new ButtonController({ disabled: isDisabled, loading: isLoading }),
    (instance) => {
      instance.syncExternal(isDisabled, isLoading);
    },
  );

  const { hovered, pressed, focusVisible: focused } = interactionState;

  const metrics = useMemo(
    () =>
      ButtonMetricsStyleResolver.resolve({
        tokens,
        size,
        baseSize: config.typography.baseSize,
        shape: props.shape,
      }),
    [tokens, size, config.typography.baseSize, props.shape],
  );
  const textStyle = useMemo(
    () => ButtonTextStyleResolver.resolve({ config, baseLetterSpacingEm: metrics.letterSpacing }),
    [config, metrics.letterSpacing],
  );
  const isUppercase = textStyle.textTransform === "uppercase";

  const surfaceState = controller.resolveSurfaceState();
  const configuredFill = useMemo(
    () =>
      ButtonFillResolver.resolve({
        tokens,
        schemeTokens: activeTokens,
        emphasis,
        tone: resolvedTone,
        hasExplicitTone,
        state: surfaceState,
      }),
    [tokens, activeTokens, emphasis, resolvedTone, hasExplicitTone, surfaceState],
  );
  const joint = useMemo(
    () =>
      ButtonGroupItemStyleResolver.resolve({
        group,
        tokens,
        schemeTokens: activeTokens,
        emphasis,
        tone: resolvedTone,
        radius: metrics.radius,
        height: metrics.height,
        fill: configuredFill,
        isActive: hovered || focused || pressed,
      }),
    [
      group,
      tokens,
      activeTokens,
      emphasis,
      resolvedTone,
      metrics.radius,
      metrics.height,
      configuredFill,
      hovered,
      focused,
      pressed,
    ],
  );
  const { isJoined } = joint;

  // A joined button that scaled, lifted, or followed the pointer would tear the bar apart.
  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isEffectivelyDisabled,
    pressScale: isJoined ? 1 : config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: isJoined ? 0 : config.interaction.hover.lift,
    reducedMotion,
  });

  const ripple = usePressRipple(
    config.interaction.press.effect === "ripple" && !isEffectivelyDisabled,
    reducedMotion,
  );
  const magnetic = useMagneticHover(
    config.interaction.hover.magnetism,
    isEffectivelyDisabled || isJoined,
    reducedMotion,
  );

  const { onPress } = props;

  const handlePress = useCallback((): void => {
    if (!controller.canTriggerPress()) {
      return;
    }
    haptics.trigger("impactLight");
    if (onPress !== undefined) {
      onPress();
    }
  }, [controller, haptics, onPress]);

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

  const fillsWidth = props.fullWidth === true || isJoined;
  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
  const outerWrapperStyle: PrimitiveStyle = useMemo(
    () => ({
      display: props.fullWidth === true ? "flex" : "inline-flex",
      width: props.fullWidth === true ? "100%" : undefined,
      ...ControlLabelStyleResolver.CONTROL,
      ...joint.containerStyle,
      ...box.outer,
    }),
    [props.fullWidth, joint.containerStyle, box.outer],
  );

  const buttonWrapperStyle: PrimitiveStyle = useMemo(
    () => ({
      display: fillsWidth ? "flex" : "inline-flex",
      width: fillsWidth ? "100%" : undefined,
      ...ControlLabelStyleResolver.WRAPPER,
      ...box.fill,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      textDecoration: "none",
      boxSizing: "border-box",
    }),
    [fillsWidth, box.fill],
  );

  const hasLabel = props.children !== undefined;
  const hasLeadingChrome = props.success === true || props.leadingIcon !== undefined;
  const hasTrailingChrome = props.trailingIcon !== undefined;

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const opticalPull =
      config.geometry.opticalIconPadding && hasLabel
        ? Math.min(4, Math.max(2, Math.round(metrics.paddingInline * 0.2)))
        : 0;
    const paddingInlineStart = hasLeadingChrome
      ? Math.max(4, metrics.paddingInline - opticalPull)
      : metrics.paddingInline;
    const paddingInlineEnd = hasTrailingChrome
      ? Math.max(4, metrics.paddingInline - opticalPull)
      : metrics.paddingInline;
    const base: PrimitiveStyle = {
      position: "relative",
      overflow: "hidden",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      width: fillsWidth ? "100%" : undefined,
      ...ControlLabelStyleResolver.WRAPPER,
      minHeight: metrics.height,
      paddingInlineStart,
      paddingInlineEnd,
      gap: metrics.gap,
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${String(metrics.lineHeight)}px`,
      letterSpacing: textStyle.letterSpacing,
      fontWeight: textStyle.fontWeight,
      textTransform: textStyle.textTransform,
      whiteSpace: "nowrap",
      ...joint.cornerStyle,
      ...configuredFill,
    };

    return { ...base, ...box.fill, ...box.surface };
  }, [
    config.geometry.opticalIconPadding,
    configuredFill,
    joint.cornerStyle,
    hasLabel,
    hasLeadingChrome,
    hasTrailingChrome,
    fillsWidth,
    metrics,
    textStyle,
    config.typography.fontFamily,
    config.typography.roles.ui,
    box,
  ]);

  const leadingSlot = useMemo(() => {
    if (props.success === true) {
      return (
        <TextPrimitive
          as="span"
          style={{
            position: "relative",
            ...ControlLabelStyleResolver.ICON,
            justifyContent: "center",
            animation: reducedMotion
              ? undefined
              : "vx-bump var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
          }}
        >
          {!reducedMotion ? (
            <TextPrimitive
              as="span"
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
          <Icon name="check-lg" size={metrics.iconSize} />
        </TextPrimitive>
      );
    }
    if (props.leadingIcon !== undefined) {
      return (
        <TextPrimitive as="span" style={ControlLabelStyleResolver.ICON}>
          <IconSlot icon={props.leadingIcon} size={metrics.iconSize} />
        </TextPrimitive>
      );
    }
    return null;
  }, [reducedMotion, props.success, props.leadingIcon, metrics.iconSize, tokens.radii.full]);

  // A loading button stays in the tab order (aria-disabled) so focus is not dropped
  // to <body> when a focused button enters its pending state.
  const nativeDisabled = isDisabled && !isFocusableWhenDisabled;
  const ariaDisabled = isEffectivelyDisabled && !nativeDisabled;

  return (
    <Box
      onPointerDown={ripple.triggerRipple}
      onPointerEnter={handleHoverIn}
      onPointerLeave={handleHoverOut}
      onPointerMove={magnetic.onPointerMove}
      style={outerWrapperStyle}
    >
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{
          display: fillsWidth ? "flex" : "inline-flex",
          width: fillsWidth ? "100%" : undefined,
          ...ControlLabelStyleResolver.WRAPPER,
          ...box.fill,
        }}
        tier="micro"
        translateX={magnetic.offsetX}
        translateY={pressMotion.translateY + magnetic.offsetY}
      >
        <PressablePrimitive
          ariaBusy={isLoading ? true : undefined}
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
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          ref={props.ref}
          style={buttonWrapperStyle}
          suppressDefaultFocusRing
          testId={props.testId}
          type={props.type ?? "button"}
        >
          <SurfaceFrame
            as="span"
            distinct
            elevated={!isJoined}
            focused={focused}
            emphasis={emphasis}
            radius={joint.radius}
            sheen={props.sheen === true && !isEffectivelyDisabled}
            state={surfaceState}
            style={surfaceStyle}
            suppressTransform
            tier="raised"
            tone={resolvedTone}
          >
            {joint.separatorStyle !== undefined ? (
              <Box ariaHidden as="span" style={joint.separatorStyle} />
            ) : null}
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
                justifyContent: "center",
                ...ControlLabelStyleResolver.WRAPPER,
                gap: metrics.gap,
                visibility: isLoading ? "hidden" : "visible",
              }}
            >
              {leadingSlot}
              {props.children !== undefined ? (
                <TextPrimitive
                  as="span"
                  numberOfLines={ControlLabelStyleResolver.resolveLineLimit(
                    props.children,
                    props.style,
                  )}
                  style={{
                    fontSize: metrics.fontSize,
                    lineHeight: `${String(metrics.lineHeight)}px`,
                    fontWeight: textStyle.fontWeight,
                    textTransform: textStyle.textTransform,
                    letterSpacing: isUppercase ? textStyle.letterSpacing : undefined,
                  }}
                >
                  {props.children}
                </TextPrimitive>
              ) : null}
              {props.trailingIcon !== undefined ? (
                <TextPrimitive as="span" style={ControlLabelStyleResolver.ICON}>
                  <IconSlot icon={props.trailingIcon} size={metrics.iconSize} />
                </TextPrimitive>
              ) : null}
            </TextPrimitive>
            {isLoading ? (
              <TextPrimitive
                as="span"
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
                  }}
                >
                  <Icon name="arrow-clockwise" size={metrics.iconSize} />
                </TextPrimitive>
              </TextPrimitive>
            ) : null}
          </SurfaceFrame>
        </PressablePrimitive>
      </MotionView>
    </Box>
  );
}
