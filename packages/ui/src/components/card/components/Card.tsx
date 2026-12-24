import { useCallback, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import {
  ConcentricRadiusContext,
  SurfaceFrame,
  useConcentricRadius,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useLongPress } from "../../../hooks/use-long-press/index.js";
import { usePressRipple } from "../../../hooks/use-press-ripple/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { ComponentTokenOverrideResolver } from "../../../shared/index.js";
import { CardController } from "../controllers/card_controller.js";
import { CardStyleResolver } from "../styles/card_style_resolver.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { CardKeyEvent } from "../types/card_key_event.js";
import type { CardProps } from "../types/card_props.js";

export function Card(props: CardProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isInteractive =
    props.interactive === true || props.onPress !== undefined || props.onLongPress !== undefined;
  const isDisabled = props.disabled === true;
  const isSelected = props.selected === true;

  const [interactionState, controller] = useMvcController<InteractionState, CardController>(
    () => new CardController({ disabled: isDisabled, selected: isSelected }),
    (ctrl) => {
      ctrl.syncExternal(isDisabled, isSelected);
    },
  );

  const pressMotion = usePressMotion({
    pressed: isInteractive && interactionState.pressed,
    hovered: isInteractive && interactionState.hovered,
    disabled: !isInteractive || isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const ripple = usePressRipple(
    isInteractive && !isDisabled && config.interaction.press.effect === "ripple",
    reducedMotion,
  );

  const tone = props.tone ?? (isSelected ? "brand" : "neutral");
  const emphasis = props.emphasis ?? config.defaults.card.emphasis;
  const tier = props.tier ?? config.defaults.card.tier;
  // The configured card color stands in for the neutral card fill. Toned, solid, and ghost cards ask
  // for a color (or none) of their own.
  const fill =
    tone === "neutral" && emphasis !== "ghost" && props.emphasis !== "solid"
      ? ComponentTokenOverrideResolver.resolveColorToken(config.defaults.tokens.cardBg)
      : undefined;
  const { activeTokens: schemeTokens } = useSurfaceContent({ tier, emphasis, tone, fill });
  const resolvedPadding = props.padding ?? tokens.spacing["4"] ?? 16;
  const concentricRadius = useConcentricRadius(0);
  const defaultCardRadius = ComponentTokenOverrideResolver.parseRadiusToken(
    config.defaults.tokens.cardRadius,
    tokens.radii[config.defaults.card.radius],
  );
  let resolvedRadius: number;
  if (props.radius !== undefined) {
    resolvedRadius = props.radius;
  } else if (
    config.defaults.card.radius === "none" &&
    config.defaults.tokens.cardRadius === undefined
  ) {
    resolvedRadius = 0;
  } else {
    resolvedRadius =
      (config.geometry.concentricRadius && config.defaults.tokens.cardRadius === undefined
        ? concentricRadius
        : undefined) ?? defaultCardRadius;
  }
  const innerRadius = TokenCompilerController.computeConcentricRadius(
    resolvedRadius,
    resolvedPadding,
    config.geometry.concentricRadius,
    config.geometry.concentricRadiusFloor,
  );
  const surfaceState = controller.resolveSurfaceState(isInteractive);

  const { onLongPress, onPress } = props;

  const longPress = useLongPress({
    enabled: !isDisabled && onLongPress !== undefined,
    onLongPress: () => {
      controller.handleLongPress(onLongPress);
    },
  });

  const handleClick = useCallback(
    (event: unknown): void => {
      controller.handleClick(event, isInteractive, onPress, tactile.trigger);
    },
    [controller, isInteractive, onPress, tactile.trigger],
  );

  const handleKeyDown = useCallback(
    (event: CardKeyEvent): void => {
      controller.handleKeyDown(event, isInteractive, onPress, tactile.trigger);
    },
    [controller, isInteractive, onPress, tactile.trigger],
  );

  const surfaceStyle = useMemo(() => {
    const containerQueryStyle =
      props.containerQuery === true && config.layout.containerQueries
        ? ({ containerType: "inline-size" } as const)
        : undefined;
    return CardStyleResolver.resolveSurfaceStyle({
      isInteractive,
      isDisabled,
      style: { ...containerQueryStyle, ...props.style },
    });
  }, [
    config.layout.containerQueries,
    isDisabled,
    isInteractive,
    props.containerQuery,
    props.style,
  ]);

  const bodyContent = (
    <ConcentricRadiusContext value={innerRadius}>
      {props.media !== undefined ? (
        <Box
          style={{
            width: "100%",
            overflow: "hidden",
            borderStartStartRadius: resolvedRadius,
            borderStartEndRadius: resolvedRadius,
          }}
          testId={props.testId !== undefined ? `${props.testId}-media` : undefined}
        >
          {props.media}
        </Box>
      ) : null}

      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["3"] ?? 12,
          padding: resolvedPadding,
          flex: 1,
          boxSizing: "border-box",
        }}
      >
        {props.header !== undefined ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
            }}
            testId={props.testId !== undefined ? `${props.testId}-header` : undefined}
          >
            {props.header}
          </Box>
        ) : null}

        {props.children !== undefined ? (
          <Box
            style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["2"] ?? 8 }}
            testId={props.testId !== undefined ? `${props.testId}-body` : undefined}
          >
            {props.children}
          </Box>
        ) : null}

        {props.footer !== undefined ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
              paddingTop: tokens.spacing["3"] ?? 12,
              borderStyle: "solid",
              borderWidth: 0,
              borderTopWidth: Math.max(1, config.surface.border.width),
              borderTopColor: schemeTokens.borderSubtle,
            }}
            testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
          >
            {props.footer}
          </Box>
        ) : null}
      </Box>
    </ConcentricRadiusContext>
  );

  const surfaceElement = (
    <SurfaceFrame
      as={props.as ?? "div"}
      emphasis={emphasis}
      fill={fill}
      id={props.id}
      padding={0}
      radius={resolvedRadius}
      ref={props.ref}
      sheen={props.sheen}
      state={surfaceState}
      style={surfaceStyle}
      suppressTransform={isInteractive}
      testID={props.testId}
      tier={tier}
      tilt={props.tilt}
      tone={tone}
    >
      {ripple.ripples.map((wave) => (
        <Box
          ariaHidden
          key={wave.id}
          style={{
            position: "absolute",
            left: wave.x - wave.size / 2,
            top: wave.y - wave.size / 2,
            width: wave.size,
            height: wave.size,
            borderRadius: tokens.radii.full,
            backgroundColor: "currentColor",
            pointerEvents: "none",
            animation:
              "vx-ripple var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-enter) forwards",
          }}
        />
      ))}
      {isInteractive ? (
        <Box
          ariaDisabled={isDisabled ? true : undefined}
          ariaLabel={props.ariaLabel}
          ariaPressed={props.selected}
          onBlur={() => {
            controller.handleBlur();
          }}
          onClick={handleClick}
          onFocus={(...args: readonly unknown[]) => {
            controller.handleFocus(args[0], focusModality.shouldShowFocusRing());
          }}
          onKeyDown={handleKeyDown}
          onPointerCancel={(event) => {
            controller.handlePointerCancel();
            longPress.handlers.onPointerCancel(event);
          }}
          onPointerDown={(event) => {
            if (controller.handlePointerDown(event)) {
              ripple.triggerRipple(event);
              longPress.handlers.onPointerDown(event);
            }
          }}
          onPointerEnter={() => {
            controller.handleHoverIn();
          }}
          onPointerLeave={() => {
            controller.handleHoverOut();
            longPress.handlers.onPointerLeave();
          }}
          onPointerMove={(event) => {
            longPress.handlers.onPointerMove(event);
          }}
          onPointerUp={(event) => {
            controller.handlePointerUp();
            longPress.handlers.onPointerUp(event);
          }}
          role="button"
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            width: "100%",
            outline: "none",
          }}
          tabIndex={isDisabled ? -1 : 0}
          testId={props.testId !== undefined ? `${props.testId}-interactive` : undefined}
        >
          {bodyContent}
        </Box>
      ) : (
        bodyContent
      )}
    </SurfaceFrame>
  );

  if (isInteractive) {
    return (
      <MotionView
        opacity={pressMotion.opacity}
        scale={pressMotion.scale}
        style={{ display: "flex", flexDirection: "column" }}
        tier="micro"
        translateY={pressMotion.translateY}
      >
        {surfaceElement}
      </MotionView>
    );
  }

  return surfaceElement;
}
