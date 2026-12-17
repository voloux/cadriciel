import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { GridController } from "../controllers/grid_controller.js";
import { GridStyleResolver } from "../styles/grid_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { GridProps } from "../types/grid_props.js";
import type { GridState } from "../types/grid_state.js";

export function Grid(props: GridProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const [state] = useMvcController<GridState, GridController>(
    () =>
      new GridController({
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (controller) => {
      controller.syncOptions({
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const computedStyle = useMemo(
    (): PrimitiveStyle =>
      GridStyleResolver.resolve({
        props,
        tokens,
        layoutTransitions: config.motion.layoutTransitions,
        reducedMotion: state.reducedMotion,
      }),
    [props, tokens, config.motion.layoutTransitions, state.reducedMotion],
  );

  return (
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
}
