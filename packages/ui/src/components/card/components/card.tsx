import { useCallback, useMemo, useRef, useState } from "react";

import { MotionView, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import {
  ConcentricRadiusContext,
  SurfaceFrame,
  useColorScheme,
  useConcentricRadius,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useLongPress } from "../../../hooks/use-long-press.js";
import { usePressRipple } from "../../../hooks/use-press-ripple.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { isFocusFromDescendant } from "../utils/is-focus-from-descendant.js";
import { isNestedInteractiveEvent } from "../utils/is-nested-interactive-event.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CardProps } from "../types/card-props.js";

interface CardKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

export function Card(props: CardProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const reducedMotion = useReducedMotion();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const longPressFiredRef = useRef(false);

  const isInteractive =
    props.interactive === true || props.onPress !== undefined || props.onLongPress !== undefined;
  const isDisabled = props.disabled === true;
  const pressMotion = usePressMotion({
    pressed: isInteractive && pressed,
    hovered: isInteractive && hovered,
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
  const isSelected = props.selected === true;
  const tone = props.tone ?? (isSelected ? "brand" : "neutral");
  const emphasis = props.emphasis ?? config.defaults.card.emphasis;
  const tier = props.tier ?? config.defaults.card.tier;
  const resolvedPadding = props.padding ?? tokens.spacing["4"] ?? 16;
  const concentricRadius = useConcentricRadius(0);
  const defaultCardRadius = tokens.radii[config.defaults.card.radius];
  let resolvedRadius: number;
  if (props.radius !== undefined) {
    resolvedRadius = props.radius;
  } else if (config.defaults.card.radius === "none") {
    resolvedRadius = 0;
  } else {
    resolvedRadius =
      (config.geometry.concentricRadius ? concentricRadius : undefined) ?? defaultCardRadius;
  }
  // Never rounder than the card itself: a 2px card must not hand 4px corners to its content.
  const innerRadius = Math.min(resolvedRadius, Math.max(4, resolvedRadius - resolvedPadding));

  let interactionState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    interactionState = "disabled";
  } else if (isInteractive && pressed) {
    interactionState = "press";
  } else if (isInteractive && focused) {
    interactionState = "focus";
  } else if (isInteractive && hovered) {
    interactionState = "hover";
  } else if (isSelected) {
    interactionState = "selected";
  }

  const { onLongPress, onPress } = props;

  const longPress = useLongPress({
    enabled: !isDisabled && onLongPress !== undefined,
    onLongPress: () => {
      longPressFiredRef.current = true;
      setPressed(false);
      onLongPress?.();
    },
  });

  const triggerPress = useCallback((): void => {
    if (!isInteractive || isDisabled) {
      return;
    }
    tactile.trigger("selection");
    if (onPress !== undefined) {
      onPress();
    }
  }, [isInteractive, isDisabled, tactile, onPress]);

  const handleClick = useCallback(
    (event: unknown): void => {
      if (longPressFiredRef.current) {
        longPressFiredRef.current = false;
        return;
      }
      if (!isInteractive || isDisabled) {
        return;
      }
      if (isNestedInteractiveEvent(event)) {
        return;
      }
      triggerPress();
    },
    [isInteractive, isDisabled, triggerPress],
  );

  const handleKeyDown = useCallback(
    (event: CardKeyEvent): void => {
      if (!isInteractive || isDisabled) {
        return;
      }
      if (isNestedInteractiveEvent(event)) {
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        triggerPress();
      }
    },
    [isInteractive, isDisabled, triggerPress],
  );

  const surfaceStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      position: "relative",
      overflow: "hidden",
      boxSizing: "border-box",
      outline: "none",
      ...(isInteractive && !isDisabled ? { cursor: "pointer" } : {}),
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [isInteractive, isDisabled, props.style]);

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
      id={props.id}
      padding={0}
      radius={resolvedRadius}
      ref={props.ref}
      sheen={props.sheen}
      state={interactionState}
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
            setFocused(false);
            setPressed(false);
          }}
          onClick={handleClick}
          onFocus={(...args: readonly unknown[]) => {
            // Focus bubbles up from nested controls; the card only rings for its own focus.
            setFocused(!isFocusFromDescendant(args[0]) && focusModality.shouldShowFocusRing());
          }}
          onKeyDown={handleKeyDown}
          onPointerCancel={(event) => {
            setPressed(false);
            longPress.handlers.onPointerCancel(event);
          }}
          onPointerDown={(event) => {
            // Pressing a nested control is not a press on the card: no press state, ripple
            // or long-press timer for it.
            if (!isDisabled && !isNestedInteractiveEvent(event)) {
              longPressFiredRef.current = false;
              setPressed(true);
              ripple.triggerRipple(event);
              longPress.handlers.onPointerDown(event);
            }
          }}
          onPointerEnter={() => {
            setHovered(true);
          }}
          onPointerLeave={() => {
            setHovered(false);
            setPressed(false);
            longPress.handlers.onPointerLeave();
          }}
          onPointerMove={(event) => {
            longPress.handlers.onPointerMove(event);
          }}
          onPointerUp={(event) => {
            setPressed(false);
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
