import { useMemo } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { SkeletonProps } from "../types/skeleton-props.js";

export function Skeleton(props: SkeletonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const variant = props.variant ?? "rect";
  const lineCount = Math.max(1, Math.floor(props.lines ?? 1));
  const isLoaded = props.loaded === true;
  const fillColor = schemeTokens.ramps.neutral.step4;
  const shimmerHighlight = schemeTokens.ramps.neutral.step3;
  const shimmerStyle: PrimitiveStyle = useMemo(
    () =>
      isMotionReduced
        ? { backgroundColor: fillColor }
        : {
            backgroundColor: fillColor,
            backgroundImage: `linear-gradient(90deg, ${fillColor} 25%, ${shimmerHighlight} 50%, ${fillColor} 75%)`,
            backgroundSize: "200% 100%",
            animation: "vx-shimmer 1.5s var(--vx-motion-ease-standard) infinite",
          },
    [isMotionReduced, fillColor, shimmerHighlight],
  );

  const lineDescriptors = useMemo(() => {
    const rows: Array<{ readonly key: string; readonly width: number | string }> = [];
    for (let index = 0; index < lineCount; index += 1) {
      const isLast = index === lineCount - 1 && lineCount > 1;
      rows.push({
        key: `skeleton-line-${String(index + 1)}`,
        width: isLast ? "70%" : (props.width ?? "100%"),
      });
    }
    return rows;
  }, [lineCount, props.width]);

  const shapeStyle: PrimitiveStyle = useMemo(() => {
    let borderRadius = tokens.radii.sm;
    if (variant === "circle") {
      borderRadius = tokens.radii.full;
    }

    const defaultWidth = variant === "circle" ? 40 : "100%";
    const defaultHeight = variant === "circle" ? 40 : 20;

    const base: PrimitiveStyle = {
      display: "block",
      width: props.width ?? defaultWidth,
      height: props.height ?? defaultHeight,
      borderRadius,
      ...shimmerStyle,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    variant,
    tokens.radii.sm,
    tokens.radii.full,
    props.width,
    props.height,
    shimmerStyle,
    props.style,
  ]);

  if (isLoaded) {
    return (
      <Box
        id={props.id}
        style={{
          ...props.style,
          animation: isMotionReduced
            ? undefined
            : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        }}
        testId={props.testId}
      >
        {props.children}
      </Box>
    );
  }

  const isHidden = props.ariaHidden ?? true;

  if (variant === "text") {
    return (
      <Box
        ariaHidden={isHidden}
        id={props.id}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          width: props.width ?? "100%",
          ...props.style,
        }}
        testId={props.testId}
      >
        {lineDescriptors.map((row, index) => (
          <Box
            key={row.key}
            style={{
              width: row.width,
              height: props.height ?? 14,
              borderRadius: tokens.radii.xs,
              ...shimmerStyle,
              animationDelay:
                !isMotionReduced && index > 0 ? `${String(index * 120)}ms` : undefined,
            }}
          />
        ))}
      </Box>
    );
  }

  return <Box ariaHidden={isHidden} id={props.id} style={shapeStyle} testId={props.testId} />;
}
