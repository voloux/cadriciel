import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import {
  ConcentricRadiusContext,
  useConcentricRadius,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AspectRatioProps } from "../types/aspect-ratio-props.js";

const DEFAULT_RATIO = 16 / 9;

export function AspectRatio(props: AspectRatioProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();
  const concentricRadius = useConcentricRadius(0);

  const safeRatio = props.ratio !== undefined && props.ratio > 0 ? props.ratio : DEFAULT_RATIO;

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const resolvedRadius = useMemo((): number => {
    if (typeof props.radius === "number") {
      return props.radius;
    }
    if (props.radius !== undefined) {
      return tokens.radii[props.radius];
    }
    if (concentricRadius !== null) {
      return concentricRadius;
    }
    return tokens.radii.none;
  }, [props.radius, tokens.radii, concentricRadius]);

  const computedStyle = useMemo((): PrimitiveStyle => {
    const transitionValue = reducedMotion
      ? undefined
      : "border-radius var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
    const base: PrimitiveStyle = {
      position: "relative",
      width: "100%",
      aspectRatio: safeRatio,
      overflow: props.overflow ?? "hidden",
      borderRadius: resolvedRadius,
      transition: transitionValue,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [safeRatio, props.overflow, resolvedRadius, reducedMotion, props.style]);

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
      <ConcentricRadiusContext value={resolvedRadius}>{props.children}</ConcentricRadiusContext>
    </Box>
  );
}
