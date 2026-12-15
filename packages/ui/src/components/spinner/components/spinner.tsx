import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, VectorCanvas } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SpinnerProps } from "../types/spinner-props.js";

function resolveSpinnerDimension(size: "sm" | "md" | "lg" | number): number {
  if (typeof size === "number") {
    return Math.max(12, size);
  }
  if (size === "sm") {
    return 16;
  }
  if (size === "lg") {
    return 32;
  }
  return 24;
}

export function Spinner(props: SpinnerProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const variant = props.variant ?? "ring";
  const dimension = resolveSpinnerDimension(props.size ?? "md");
  const tone = props.tone ?? "brand";
  const ramp = schemeTokens.ramps[tone];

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
        stroke: ramp.step4,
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
  }, [dimension, ramp.step4, ramp.step9, lineCap]);

  const dotSize = Math.max(4, Math.round(dimension / 4));
  const dotDescriptors: ReadonlyArray<{
    readonly key: string;
    readonly opacity: number;
    readonly delayMs: number;
  }> = [
    { key: "dot-leading", opacity: 0.4, delayMs: 0 },
    { key: "dot-middle", opacity: 0.7, delayMs: 160 },
    { key: "dot-trailing", opacity: 1, delayMs: 320 },
  ];

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Loading"}
      ariaLive="polite"
      id={props.id}
      role="status"
      style={containerStyle}
      testId={props.testId}
    >
      {variant === "dots" ? (
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            gap: Math.max(3, Math.round(dotSize * 0.6)),
          }}
        >
          {dotDescriptors.map((dot) => (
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
          }}
        >
          <VectorCanvas ariaHidden height={dimension} paths={ringPaths} width={dimension} />
        </Box>
      )}
    </Box>
  );
}
