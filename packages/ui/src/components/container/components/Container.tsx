import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, SafeAreaPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { ContainerController } from "../controllers/container_controller.js";
import { ContainerStyleResolver } from "../styles/container_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ContainerProps } from "../types/container_props.js";
import type { ContainerState } from "../types/container_state.js";

export function Container(props: ContainerProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const [state] = useMvcController<ContainerState, ContainerController>(
    () =>
      new ContainerController({
        safeArea: props.safeArea,
        configSafeArea: config.layout.safeArea,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (controller) => {
      controller.syncOptions({
        safeArea: props.safeArea,
        configSafeArea: config.layout.safeArea,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const computedStyle = useMemo(
    (): PrimitiveStyle =>
      ContainerStyleResolver.resolve({ props, tokens, config, reducedMotion: state.reducedMotion }),
    [props, tokens, config, state.reducedMotion],
  );

  const content = (
    <Box
      ariaLabel={props.ariaLabel}
      as={props.as}
      id={props.id}
      ref={props.ref}
      role={props.role}
      style={computedStyle}
      testId={props.testId}
    >
      {props.children}
    </Box>
  );

  if (state.useSafeArea) {
    return (
      <SafeAreaPrimitive
        edges={ContainerController.HORIZONTAL_SAFE_EDGES}
        testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
      >
        {content}
      </SafeAreaPrimitive>
    );
  }

  return content;
}
