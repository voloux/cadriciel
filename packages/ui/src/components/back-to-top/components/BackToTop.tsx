import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  Icon,
  PressablePrimitive,
  SafeAreaPrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { ButtonRadiusResolver, PaintStyleResolver } from "../../../shared/index.js";
import { BackToTopController } from "../controllers/back_to_top_controller.js";
import { BackToTopStyleResolver } from "../styles/back_to_top_style_resolver.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";

import type { BackToTopProps } from "../types/back_to_top_props.js";

export function BackToTop(props: BackToTopProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const haptics = useHaptics(config.interaction.haptics);

  const isVisible = props.visible !== false;
  const isDisabled = props.disabled === true;

  const [interaction, controller] = useMvcController<InteractionState, BackToTopController>(
    () => new BackToTopController({ disabled: isDisabled }),
    (ctrl) => {
      ctrl.syncDisabled(isDisabled);
    },
  );

  const pressMotion = usePressMotion({
    pressed: interaction.pressed,
    hovered: interaction.hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const ringPaths = useMemo(
    () =>
      BackToTopStyleResolver.resolveRingPaths({
        progress: props.progress,
        schemeTokens,
        isMotionReduced,
      }),
    [props.progress, schemeTokens, isMotionReduced],
  );

  const given = useMemo(() => PaintStyleResolver.split(props.style), [props.style]);
  const containerStyle = useMemo(
    () => BackToTopStyleResolver.resolveContainerStyle({ config, tokens, style: given.outer }),
    [config, tokens, given.outer],
  );

  if (!isVisible) {
    return null;
  }

  const surfaceState = BackToTopStyleResolver.resolveSurfaceState({
    isDisabled,
    pressed: interaction.pressed,
    hovered: interaction.hovered,
  });

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  return (
    <SafeAreaPrimitive edges={safeAreaEdges} style={containerStyle}>
      <PressablePrimitive
        ariaLabel={props.ariaLabel ?? "Back to top"}
        disabled={isDisabled}
        id={props.id}
        onHoverIn={() => {
          controller.handleHoverIn(isDisabled);
        }}
        onHoverOut={() => {
          controller.handleHoverOut();
        }}
        onPress={() => {
          controller.handlePress({
            disabled: isDisabled,
            onPress: props.onPress,
            onHaptic: haptics.trigger,
          });
        }}
        onPressIn={() => {
          controller.handlePressIn(isDisabled);
        }}
        onPressOut={() => {
          controller.handlePressOut();
        }}
        ref={props.ref}
        style={{
          position: "relative",
          display: "inline-flex",
          padding: 0,
          margin: 0,
          borderWidth: 0,
          borderRadius: ButtonRadiusResolver.resolveRound(tokens),
          ...given.corners,
          backgroundColor: "transparent",
        }}
        testId={props.testId}
        type="button"
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ position: "relative", display: "inline-flex" }}
          tier="standard"
          translateY={pressMotion.translateY}
        >
          <SurfaceFrame
            as="span"
            emphasis="soft"
            radius={ButtonRadiusResolver.resolveRound(tokens)}
            state={surfaceState}
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: BackToTopStyleResolver.buttonSizePx,
              height: BackToTopStyleResolver.buttonSizePx,
              boxSizing: "border-box",
              animation: !isMotionReduced
                ? "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                : undefined,
              ...given.paint,
            }}
            suppressTransform
            tier="floating"
            tone="neutral"
          >
            {ringPaths.length > 0 ? (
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
                <VectorCanvas
                  ariaHidden
                  height={BackToTopStyleResolver.buttonSizePx}
                  paths={ringPaths}
                  testId={props.testId !== undefined ? `${props.testId}-progress` : undefined}
                  width={BackToTopStyleResolver.buttonSizePx}
                />
              </TextPrimitive>
            ) : null}
            <TextPrimitive
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform:
                  interaction.hovered && !isMotionReduced ? "translateY(-2px)" : "translateY(0)",
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
            >
              <Icon name="arrow-up" size={TextScaleResolver.resolve(tokens, 18)} />
            </TextPrimitive>
          </SurfaceFrame>
        </MotionView>
      </PressablePrimitive>
    </SafeAreaPrimitive>
  );
}
