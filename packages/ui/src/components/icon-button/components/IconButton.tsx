import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { InputModalityController, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useLiveAnnouncer,
  useVolouxConfig,
  useVolouxContext,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useAnchoredPanel } from "../../../hooks/use-anchored-panel/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useMagneticHover } from "../../../hooks/use-magnetic-hover/index.js";
import { usePressRipple } from "../../../hooks/use-press-ripple/index.js";
import {
  AnchoredPanel,
  BoxStyleResolver,
  ButtonFillResolver,
  ComponentTokenOverrideResolver,
  HintController,
  IconSlot,
} from "../../../shared/index.js";
import { ButtonGroupContext, ButtonGroupItemStyleResolver } from "../../button-group/index.js";
import { IconButtonController } from "../controllers/icon_button_controller.js";
import { IconButtonRadiusStyleResolver } from "../styles/icon_button_radius_style_resolver.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { BoxPointerEvent, PrimitiveStyle } from "@voloux/ui/primitives";

import type { IconButtonProps } from "../types/icon_button_props.js";
import type { IconButtonTooltipRequest } from "../types/icon_button_tooltip_request.js";

export function IconButton(props: IconButtonProps): ReactElement {
  const config = useVolouxConfig();
  const { tokens, activeTokens } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const { announce } = useLiveAnnouncer();
  const group = useContext(ButtonGroupContext);
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);
  const tooltipId = useId();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const size = props.size ?? group?.size ?? "md";
  const emphasis = props.emphasis ?? group?.emphasis ?? config.defaults.button.emphasis;
  const tone = props.tone ?? group?.tone ?? "neutral";
  const hasExplicitTone = props.tone !== undefined || group?.tone !== undefined;
  const shape = props.shape ?? "rounded";
  const isActive = props.active === true;
  const isDisabled = props.disabled === true || group?.disabled === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const isFocusableWhenDisabled =
    props.accessibleDisabled === true || props.focusableWhenDisabled === true;

  const prevLoadingRef = useRef(isLoading);
  useEffect(() => {
    if (!prevLoadingRef.current && isLoading) {
      announce(messages.loading, "polite");
    }
    prevLoadingRef.current = isLoading;
  }, [announce, isLoading, messages.loading]);

  const [interactionState, controller] = useMvcController<InteractionState, IconButtonController>(
    () =>
      new IconButtonController({ disabled: isDisabled, loading: isLoading, selected: isActive }),
    (instance) => {
      instance.syncExternal(isDisabled, isLoading, isActive);
    },
  );

  const { hovered, pressed, focused, focusVisible } = interactionState;
  // Hovering and the keyboard ask for the tooltip. A press puts its text away, but a new text
  // answers the press, for example with "Copied".
  const [tooltipRequest, setTooltipRequest] = useState<IconButtonTooltipRequest | null>(null);

  const dimension = tokens.controlHeights[size];
  // Without an explicit `shape` prop the brand-wide button shape applies, so pill and
  // sharp presets restyle icon buttons together with every other button.
  const configShape = config.defaults.button.shape;
  let radius = IconButtonRadiusStyleResolver.resolve({
    tokens,
    dimension,
    shape,
    borderRadiusCap: config.geometry.borderRadiusCap,
  });
  if (props.shape === undefined && configShape === "sharp") {
    radius = 0;
  } else if (props.shape === undefined && configShape === "pill") {
    radius = tokens.radii.full;
  }
  if (props.shape === undefined) {
    radius = ComponentTokenOverrideResolver.parseRadiusToken(
      config.defaults.tokens.buttonRadius,
      radius,
    );
  }
  const minTouchTarget = config.geometry.touchTargetMin;
  const hitSlop = Math.max(0, Math.ceil((minTouchTarget - dimension) / 2));

  const surfaceState = controller.resolveSurfaceState();
  const configuredFill = useMemo(
    () =>
      ButtonFillResolver.resolve({
        tokens,
        schemeTokens: activeTokens,
        emphasis,
        tone,
        hasExplicitTone,
        state: surfaceState,
      }),
    [tokens, activeTokens, emphasis, tone, hasExplicitTone, surfaceState],
  );
  const isRaised = isActive || hovered || focused || pressed;
  const joint = useMemo(
    () =>
      ButtonGroupItemStyleResolver.resolve({
        group,
        tokens,
        schemeTokens: activeTokens,
        emphasis,
        tone,
        radius,
        height: dimension,
        fill: configuredFill,
        isActive: isRaised,
      }),
    [group, tokens, activeTokens, emphasis, tone, radius, dimension, configuredFill, isRaised],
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

  const handleHoverIn = useCallback(
    (event: object): void => {
      controller.handleHoverIn();
      setTooltipRequest(HintController.mayShowOnHover(event) ? {} : null);
    },
    [controller],
  );

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
    magnetic.onPointerLeave();
    setTooltipRequest(null);
  }, [controller, magnetic]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
    if (InputModalityController.shouldShowFocusVisible()) {
      setTooltipRequest({});
    }
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    setTooltipRequest(null);
  }, [controller]);

  const { tooltip } = props;
  const handleUse = useCallback(
    (event: object): void => {
      if (HintController.isUsed(event)) {
        const opensPanel = HintController.opensPanel(event);
        setTooltipRequest((request) =>
          request === null || opensPanel ? null : { answeredText: tooltip },
        );
      }
    },
    [tooltip],
  );

  const { triggerRipple } = ripple;
  const handlePointerDown = useCallback(
    (event: BoxPointerEvent): void => {
      triggerRipple(event);
      handleUse(event);
    },
    [handleUse, triggerRipple],
  );

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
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
      ...joint.cornerStyle,
      ...configuredFill,
    };

    return { ...base, ...box.fill, ...box.surface };
  }, [dimension, joint.cornerStyle, configuredFill, box]);

  const showTooltip =
    tooltip !== undefined &&
    tooltip.length > 0 &&
    tooltipRequest !== null &&
    tooltipRequest.answeredText !== tooltip &&
    (hovered || focused);
  useEffect(
    () =>
      showTooltip
        ? HintController.watchEscape(
            () => null,
            () => {
              setTooltipRequest(null);
            },
          )
        : undefined,
    [showTooltip],
  );
  const containerRef = useRef<unknown>(null);
  const tooltipPosition = useAnchoredPanel({
    anchorRef: containerRef,
    open: showTooltip,
    inert: true,
    side: "top",
    align: "center",
    offset: tokens.spacing["1.5"] ?? 6,
    zIndex: config.layout.zIndex.tooltip,
  });

  const iconSize = TextScaleResolver.resolve(tokens, IconButtonController.resolveIconSize(size));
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
    <IconSlot icon={rawIcon} size={iconSize} />
  );

  // Loading keeps the button focusable (aria-disabled) so focus is not dropped mid-action.
  const nativeDisabled = isDisabled && !isFocusableWhenDisabled;
  const ariaDisabled = isEffectivelyDisabled && !nativeDisabled;

  return (
    <Box
      ref={containerRef}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        ...joint.containerStyle,
        // In a crowded or wide row or button group, only the buttons with a label change their size.
        flexGrow: 0,
        flexShrink: 0,
        ...box.outer,
      }}
    >
      <Box
        onPointerDown={handlePointerDown}
        onPointerEnter={handleHoverIn}
        onPointerLeave={handleHoverOut}
        onPointerMove={magnetic.onPointerMove}
        style={{ display: "inline-flex", ...box.fill }}
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ display: "inline-flex", ...box.fill }}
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
            expandHitTarget={dimension < minTouchTarget || size === "xs" || size === "sm"}
            hitSlop={hitSlop}
            id={props.id}
            onBlur={handleBlur}
            onFocus={handleFocus}
            onKeyDown={handleUse}
            onPress={handlePress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            ref={props.ref}
            style={{
              display: "inline-flex",
              ...box.fill,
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
              distinct
              elevated={!isJoined}
              focused={focusVisible}
              emphasis={emphasis}
              radius={joint.radius}
              state={surfaceState}
              style={surfaceStyle}
              suppressTransform
              tier="raised"
              tone={tone}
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
        <AnchoredPanel passive position={tooltipPosition}>
          <Box
            id={tooltipId}
            role="tooltip"
            style={{
              transformOrigin: tooltipPosition.transformOrigin,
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
              }}
              tier="floating"
              tone="neutral"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                }}
              >
                {props.tooltip}
              </TextPrimitive>
            </SurfaceFrame>
          </Box>
        </AnchoredPanel>
      ) : null}
    </Box>
  );
}
