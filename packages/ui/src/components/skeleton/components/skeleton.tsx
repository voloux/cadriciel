import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SkeletonProps } from "../types/skeleton-props.js";

const NATURAL_LINE_WIDTHS: readonly string[] = ["100%", "92%", "96%", "68%"];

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
  const isRtl = config.layout.direction === "rtl";
  const fillColor = schemeTokens.ramps.neutral.step3;
  const shimmerHighlight =
    scheme === "dark" ? schemeTokens.ramps.neutral.step5 : schemeTokens.ramps.neutral.step1;
  const shimmerStyle: PrimitiveStyle = useMemo(
    () =>
      isMotionReduced
        ? { backgroundColor: fillColor }
        : {
            backgroundColor: fillColor,
            backgroundImage: `linear-gradient(${isRtl ? "270deg" : "90deg"}, ${fillColor} 25%, ${shimmerHighlight} 50%, ${fillColor} 75%)`,
            backgroundSize: "200% 100%",
            transformOrigin: isRtl ? "right center" : "left center",
            animation: "vx-shimmer 1.5s var(--vx-motion-ease-standard) infinite",
          },
    [isMotionReduced, isRtl, fillColor, shimmerHighlight],
  );

  const lineDescriptors = useMemo(() => {
    const rows: Array<{ readonly key: string; readonly width: number | string }> = [];
    for (let index = 0; index < lineCount; index += 1) {
      let width: number | string;
      if (lineCount === 1) {
        width = props.width ?? "100%";
      } else if (index === lineCount - 1) {
        width = "68%";
      } else {
        width = NATURAL_LINE_WIDTHS[index % 3] ?? "100%";
      }
      rows.push({ key: `skeleton-line-${String(index + 1)}`, width });
    }
    return rows;
  }, [lineCount, props.width]);

  const shapeRadius = variant === "circle" ? tokens.radii.full : tokens.radii.sm;

  const shapeStyle: PrimitiveStyle = useMemo(() => {
    const defaultWidth = variant === "circle" ? 40 : "100%";
    const defaultHeight = variant === "circle" ? 40 : 20;

    const base: PrimitiveStyle = {
      display: "block",
      width: props.width ?? defaultWidth,
      height: props.height ?? defaultHeight,
      borderRadius: shapeRadius,
      ...shimmerStyle,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [variant, props.width, props.height, shapeRadius, shimmerStyle, props.style]);

  if (isLoaded) {
    return (
      <Box
        id={props.id}
        style={{
          ...props.style,
          animation: isMotionReduced
            ? undefined
            : "vx-fade-in var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={props.testId}
      >
        {props.children}
      </Box>
    );
  }

  const isHidden = props.ariaHidden ?? true;
  // An exposed placeholder is an empty div to assistive tech unless it says what it stands for.
  const exposedRole = isHidden ? undefined : "status";
  const exposedLabel = isHidden ? undefined : "Loading";
  const exposedBusy = isHidden ? undefined : true;

  if (variant === "text") {
    return (
      <Box
        ariaBusy={exposedBusy}
        ariaHidden={isHidden}
        ariaLabel={exposedLabel}
        id={props.id}
        role={exposedRole}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: tokens.spacing["2"] ?? 8,
          width: props.width ?? "100%",
          ...props.style,
        }}
        testId={props.testId}
      >
        {lineDescriptors.map((row, index) => (
          <Box
            key={row.key}
            style={{
              display: "block",
              width: row.width,
              height: props.height ?? 14,
              borderRadius: tokens.radii.xs,
              ...shimmerStyle,
              animationDelay:
                !isMotionReduced && index > 0 ? `${String(index * 100)}ms` : undefined,
            }}
          />
        ))}
      </Box>
    );
  }

  return (
    <Box
      ariaBusy={exposedBusy}
      ariaHidden={isHidden}
      ariaLabel={exposedLabel}
      id={props.id}
      role={exposedRole}
      style={shapeStyle}
      testId={props.testId}
    />
  );
}
