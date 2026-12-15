import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, SafeAreaPrimitive } from "@voloux/ui/primitives";
import { useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { buildContainerStyle } from "../styles/build-container-style.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ContainerProps } from "../types/container-props.js";

const HORIZONTAL_SAFE_EDGES: ReadonlyArray<"left" | "right"> = ["left", "right"];

export function Container(props: ContainerProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const computedStyle = useMemo((): PrimitiveStyle => {
    const base = buildContainerStyle(props, tokens, config);
    if (config.motion.layoutTransitions && !reducedMotion && base.transition === undefined) {
      return {
        ...base,
        transition:
          "max-width var(--vx-motion-duration-base) var(--vx-motion-ease-standard), padding var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      };
    }
    return base;
  }, [props, tokens, config, reducedMotion]);

  const useSafeArea = props.safeArea ?? config.layout.safeArea === "auto";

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

  if (useSafeArea) {
    return (
      <SafeAreaPrimitive
        edges={HORIZONTAL_SAFE_EDGES}
        testId={props.testId !== undefined ? `${props.testId}-safe-area` : undefined}
      >
        {content}
      </SafeAreaPrimitive>
    );
  }

  return content;
}
