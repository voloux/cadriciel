import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { buildGridStyle } from "../styles/build-grid-style.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { GridProps } from "../types/grid-props.js";

export function Grid(props: GridProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const computedStyle = useMemo((): PrimitiveStyle => {
    const base = buildGridStyle(props, tokens);
    if (config.motion.layoutTransitions && !reducedMotion && base.transition === undefined) {
      return {
        ...base,
        transition: "gap var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      };
    }
    return base;
  }, [props, tokens, config.motion.layoutTransitions, reducedMotion]);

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
