import { useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import {
  ConcentricRadiusContext,
  useConcentricRadius,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { RatioFrameStyleResolver } from "../../../shared/index.js";
import { AspectRatioController } from "../controllers/aspect_ratio_controller.js";
import { AspectRatioStyleResolver } from "../styles/aspect_ratio_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AspectRatioProps } from "../types/aspect_ratio_props.js";
import type { AspectRatioState } from "../types/aspect_ratio_state.js";

export function AspectRatio(props: AspectRatioProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const systemReducedMotion = useReducedMotion();
  const concentricRadius = useConcentricRadius(0);

  const [state] = useMvcController<AspectRatioState, AspectRatioController>(
    () =>
      new AspectRatioController({
        ratio: props.ratio,
        radius: props.radius,
        radii: tokens.radii,
        concentricRadius,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      }),
    (controller) => {
      controller.syncOptions({
        ratio: props.ratio,
        radius: props.radius,
        radii: tokens.radii,
        concentricRadius,
        systemReducedMotion,
        configReducedMotion: config.motion.reducedMotion,
        durationScale: config.motion.durationScale,
      });
    },
  );

  const hasContentBox = AspectRatioStyleResolver.hasContentBox(props);
  const computedStyle = useMemo(
    (): PrimitiveStyle =>
      AspectRatioStyleResolver.resolve({
        safeRatio: state.safeRatio,
        hasContentBox,
        overflow: props.overflow,
        resolvedRadius: state.resolvedRadius,
        reducedMotion: state.reducedMotion,
        style: props.style,
      }),
    [
      state.safeRatio,
      hasContentBox,
      props.overflow,
      state.resolvedRadius,
      state.reducedMotion,
      props.style,
    ],
  );

  return (
    <ConcentricRadiusContext value={state.resolvedRadius}>
      <Box
        ariaLabel={props.ariaLabel}
        as={props.as}
        id={props.id}
        ref={props.ref}
        role={props.role}
        style={computedStyle}
        testId={props.testId}
      >
        {hasContentBox ? (
          <Box as={props.as === "span" ? "span" : "div"} style={RatioFrameStyleResolver.CONTENT}>
            {props.children}
          </Box>
        ) : (
          props.children
        )}
      </Box>
    </ConcentricRadiusContext>
  );
}
