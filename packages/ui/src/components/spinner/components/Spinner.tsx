import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useAnimationPaused, useReducedMotion } from "@voloux/ui/motion";
import { Box, VectorCanvas } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { trimEllipsis } from "../../../shared/index.js";
import { SpinnerController } from "../controllers/spinner_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SpinnerProps } from "../types/spinner_props.js";
import type { SpinnerState } from "../types/spinner_state.js";

export function Spinner(props: SpinnerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const rootRef = useRef<unknown>(null);
  const animationPaused = useAnimationPaused(rootRef, config.motion.pauseOffscreenAnimations);
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const variant = props.variant ?? "ring";
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";
  const ramp = schemeTokens.ramps[tone];
  const trackColor = TonalFillResolver.resolve(schemeTokens, "medium", tone);

  const [state] = useMvcController<SpinnerState, SpinnerController>(
    () => new SpinnerController({ variant, size, tokens }),
    (instance) => {
      instance.syncOptions({ variant, size, tokens });
    },
  );

  const { dimension, dotSize } = state;

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const lineCap = config.icons.lineCap;

  const ringPaths = useMemo(() => {
    const strokeWidth = Math.max(2, Math.round(dimension / 9));
    const r = (dimension - strokeWidth) / 2;
    const c = dimension / 2;
    const topY = c - r;
    const bottomY = c + r;
    const rightX = c + r;
    const leftX = c - r;
    return [
      {
        d: `M ${c.toFixed(2)} ${topY.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 1 1 ${(c - 0.01).toFixed(2)} ${topY.toFixed(2)}`,
        stroke: trackColor,
        strokeWidth,
        strokeLinecap: lineCap,
        opacity: 0.65,
      },
      {
        d: `M ${leftX.toFixed(2)} ${c.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${c.toFixed(2)} ${topY.toFixed(2)}`,
        stroke: ramp.step9,
        strokeWidth,
        strokeLinecap: lineCap,
        opacity: 0.32,
      },
      {
        d: `M ${c.toFixed(2)} ${topY.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${rightX.toFixed(2)} ${c.toFixed(2)}`,
        stroke: ramp.step9,
        strokeWidth,
        strokeLinecap: lineCap,
        opacity: 0.68,
      },
      {
        d: `M ${rightX.toFixed(2)} ${c.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${c.toFixed(2)} ${bottomY.toFixed(2)}`,
        stroke: ramp.step9,
        strokeWidth,
        strokeLinecap: lineCap,
        opacity: 1,
      },
    ];
  }, [dimension, trackColor, ramp.step9, lineCap]);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? trimEllipsis(messages.loading)}
      ariaLive="polite"
      id={props.id}
      ref={rootRef}
      role="status"
      style={containerStyle}
      testId={props.testId}
    >
      {state.variant === "dots" ? (
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: Math.max(3, Math.round(dotSize * 0.6)),
          }}
        >
          {SpinnerController.DOT_DESCRIPTORS.map((dot) => (
            <Box
              key={dot.key}
              style={{
                width: dotSize,
                height: dotSize,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step9,
                opacity: isMotionReduced ? dot.opacity : 0.35,
                animation: isMotionReduced
                  ? undefined
                  : `vx-pulse-soft 1.1s var(--vx-motion-ease-standard) ${String(dot.delayMs)}ms infinite`,
                animationPlayState: !isMotionReduced && animationPaused ? "paused" : undefined,
              }}
            />
          ))}
        </Box>
      ) : (
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: dimension,
            height: dimension,
            animation: isMotionReduced ? undefined : "vx-spin 0.85s linear infinite",
            animationPlayState: !isMotionReduced && animationPaused ? "paused" : undefined,
          }}
        >
          <VectorCanvas ariaHidden height={dimension} paths={ringPaths} width={dimension} />
        </Box>
      )}
    </Box>
  );
}
