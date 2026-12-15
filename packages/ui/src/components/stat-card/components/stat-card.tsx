import { useCallback, useEffect, useMemo, useState } from "react";

import { useAnimatedNumber, useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Text } from "../../text/index.js";
import { buildSparklinePath } from "../utils/build-sparkline-path.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { StatCardProps } from "../types/stat-card-props.js";

const SPARKLINE_WIDTH = 160;
const SPARKLINE_HEIGHT = 44;
const NUMERIC_STRING_PATTERN = /^([^0-9-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/;

interface ParsedStatValue {
  readonly isNumeric: boolean;
  readonly target: number;
  readonly prefix: string;
  readonly suffix: string;
  readonly decimals: number;
  readonly useGrouping: boolean;
  readonly rawText: string;
}

function parseStatValue(value: string | number): ParsedStatValue {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return {
        isNumeric: false,
        target: 0,
        prefix: "",
        suffix: "",
        decimals: 0,
        useGrouping: false,
        rawText: String(value),
      };
    }
    const text = String(value);
    const dotIndex = text.indexOf(".");
    return {
      isNumeric: true,
      target: value,
      prefix: "",
      suffix: "",
      decimals: dotIndex === -1 ? 0 : text.length - dotIndex - 1,
      useGrouping: false,
      rawText: text,
    };
  }

  const match = NUMERIC_STRING_PATTERN.exec(value);
  if (match === null) {
    return {
      isNumeric: false,
      target: 0,
      prefix: "",
      suffix: "",
      decimals: 0,
      useGrouping: false,
      rawText: value,
    };
  }

  const prefix = match[1] ?? "";
  const numberPart = match[2] ?? "";
  const suffix = match[3] ?? "";
  const normalized = numberPart.replaceAll(",", "");
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return {
      isNumeric: false,
      target: 0,
      prefix: "",
      suffix: "",
      decimals: 0,
      useGrouping: false,
      rawText: value,
    };
  }

  const dotIndex = normalized.indexOf(".");
  return {
    isNumeric: true,
    target: parsed,
    prefix,
    suffix,
    decimals: dotIndex === -1 ? 0 : normalized.length - dotIndex - 1,
    useGrouping: numberPart.includes(","),
    rawText: value,
  };
}

function formatAnimatedStatValue(parsed: ParsedStatValue, animatedValue: number): string {
  if (!parsed.isNumeric) {
    return parsed.rawText;
  }
  const rounded =
    parsed.decimals > 0
      ? Number(animatedValue.toFixed(parsed.decimals))
      : Math.round(animatedValue);
  if (parsed.useGrouping) {
    const formatted = rounded.toLocaleString("en-US", {
      minimumFractionDigits: parsed.decimals,
      maximumFractionDigits: parsed.decimals,
    });
    return `${parsed.prefix}${formatted}${parsed.suffix}`;
  }
  const formatted = parsed.decimals > 0 ? rounded.toFixed(parsed.decimals) : String(rounded);
  return `${parsed.prefix}${formatted}${parsed.suffix}`;
}

export function StatCard(props: StatCardProps): ReactElement {
  const {
    label,
    value,
    delta,
    baseline,
    deltaTone = "neutral",
    sparklineData,
    sparklineLabel,
    tilt,
    ariaLabel,
    id,
    testId,
    style,
    ref,
  } = props;

  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const parsedValue = useMemo(() => parseStatValue(value), [value]);
  const animatedNumeric = useAnimatedNumber(parsedValue.target, {
    disabled: !parsedValue.isNumeric || reducedMotion,
  });
  const displayValue = useMemo(
    () => formatAnimatedStatValue(parsedValue, animatedNumeric),
    [parsedValue, animatedNumeric],
  );

  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const [sparklineDrawn, setSparklineDrawn] = useState<boolean>(
    () => reducedMotion || typeof globalThis.requestAnimationFrame !== "function",
  );

  useEffect(() => {
    if (reducedMotion || sparklineDrawn || typeof globalThis.requestAnimationFrame !== "function") {
      return undefined;
    }
    const rafId = globalThis.requestAnimationFrame(() => {
      setSparklineDrawn(true);
    });
    return () => {
      globalThis.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, sparklineDrawn]);

  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const strokeTone = deltaTone === "neutral" ? "brand" : deltaTone;
  const strokeRamp = schemeTokens.ramps[strokeTone];

  const geometry = useMemo(() => {
    if (sparklineData === undefined || sparklineData.length === 0) {
      return null;
    }
    return buildSparklinePath(sparklineData, SPARKLINE_WIDTH, SPARKLINE_HEIGHT, 4);
  }, [sparklineData]);

  const activePoint =
    geometry !== null && hoveredPointIndex !== null
      ? (geometry.points[hoveredPointIndex] ?? null)
      : null;

  const vectorPaths = useMemo(() => {
    if (geometry === null || geometry.linePath.length === 0) {
      return [];
    }
    const list: Array<{
      readonly d: string;
      readonly fill?: string | undefined;
      readonly stroke?: string | undefined;
      readonly strokeWidth?: number | undefined;
      readonly strokeLinecap?: "round" | undefined;
      readonly strokeLinejoin?: "round" | undefined;
      readonly strokeDasharray?: string | number | undefined;
      readonly strokeDashoffset?: number | undefined;
      readonly transition?: string | undefined;
      readonly opacity?: number | undefined;
    }> = [];

    if (geometry.areaPath.length > 0) {
      list.push({
        d: geometry.areaPath,
        fill: strokeRamp.step4,
        opacity: sparklineDrawn || reducedMotion ? 0.45 : 0,
        transition: reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      });
    }

    list.push({
      d: geometry.linePath,
      fill: "none",
      stroke: strokeRamp.step9,
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeDasharray: reducedMotion ? undefined : 360,
      strokeDashoffset: sparklineDrawn || reducedMotion ? 0 : 360,
      transition: reducedMotion
        ? undefined
        : "stroke-dashoffset var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-enter)",
    });

    return list;
  }, [geometry, strokeRamp.step4, strokeRamp.step9, sparklineDrawn, reducedMotion]);

  const handleLeaveSparkline = useCallback((): void => {
    setHoveredPointIndex(null);
  }, []);

  const cardStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2.5"] ?? 10,
      padding: tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
      width: "100%",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, style]);

  return (
    <Box
      ariaLabel={ariaLabel ?? label}
      as="article"
      id={id}
      ref={ref}
      style={{ width: "100%" }}
      testId={testId}
    >
      <SurfaceFrame
        emphasis="outline"
        radius={tokens.radii.lg}
        style={cardStyle}
        tier="raised"
        tilt={tilt}
        tone="neutral"
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${tokens.typography.xs.lineHeight}px`,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
              color: schemeTokens.foregroundMuted,
            }}
            testId={testId !== undefined ? `${testId}-label` : undefined}
          >
            {label}
          </TextPrimitive>

          {activePoint !== null ? (
            <SurfaceFrame
              as="span"
              emphasis="soft"
              radius={tokens.radii.sm}
              style={{ display: "inline-flex", alignItems: "center", paddingInline: 6, height: 20 }}
              tier="base"
              tone={strokeTone}
            >
              <Text
                size="xs"
                tabularNumerals
                testId={testId !== undefined ? `${testId}-scrub-value` : undefined}
                weight="semibold"
              >
                {String(activePoint.value)}
              </Text>
            </SurfaceFrame>
          ) : null}
        </Box>

        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
            flexWrap: "wrap",
          }}
        >
          <Text
            size="xl"
            tabularNumerals
            testId={testId !== undefined ? `${testId}-value` : undefined}
            weight="bold"
          >
            {displayValue}
          </Text>

          {delta !== undefined ? (
            <SurfaceFrame
              as="span"
              emphasis="soft"
              radius={tokens.radii.full}
              style={{
                display: "inline-flex",
                alignItems: "center",
                paddingInline: 8,
                height: 22,
                animation: reducedMotion
                  ? undefined
                  : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
              tier="base"
              tone={deltaTone}
            >
              <Text
                size="xs"
                tabularNumerals
                testId={testId !== undefined ? `${testId}-delta` : undefined}
                tone={deltaTone}
                weight="semibold"
              >
                {delta}
              </Text>
            </SurfaceFrame>
          ) : null}
        </Box>

        {baseline !== undefined ? (
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${tokens.typography.xs.lineHeight}px`,
              color: schemeTokens.foregroundMuted,
            }}
            testId={testId !== undefined ? `${testId}-baseline` : undefined}
          >
            {baseline}
          </TextPrimitive>
        ) : null}

        {geometry !== null && vectorPaths.length > 0 ? (
          <Box
            onPointerLeave={handleLeaveSparkline}
            style={{ position: "relative", width: SPARKLINE_WIDTH, height: SPARKLINE_HEIGHT }}
            testId={testId !== undefined ? `${testId}-sparkline` : undefined}
          >
            <VectorCanvas
              ariaLabel={sparklineLabel ?? `${label} trend`}
              height={SPARKLINE_HEIGHT}
              paths={vectorPaths}
              role="img"
              testId={testId !== undefined ? `${testId}-sparkline-svg` : undefined}
              width={SPARKLINE_WIDTH}
            />
            {activePoint !== null ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: 7,
                  height: 7,
                  borderRadius: tokens.radii.full,
                  backgroundColor: strokeRamp.step9,
                  pointerEvents: "none",
                  transform: `translate3d(${String(activePoint.x - 3.5)}px, ${String(activePoint.y - 3.5)}px, 0)`,
                  transition: reducedMotion
                    ? undefined
                    : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                }}
              />
            ) : null}
            <Box style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "row" }}>
              {geometry.points.map((point) => (
                <PressablePrimitive
                  ariaLabel={`Data point ${String(point.index + 1)}: ${String(point.value)}`}
                  key={`${String(point.index)}-${String(point.value)}`}
                  onBlur={handleLeaveSparkline}
                  onFocus={() => {
                    setHoveredPointIndex(point.index);
                  }}
                  onHoverIn={() => {
                    setHoveredPointIndex(point.index);
                  }}
                  onPress={() => {
                    setHoveredPointIndex(point.index);
                  }}
                  style={{
                    flex: 1,
                    height: "100%",
                    padding: 0,
                    margin: 0,
                    borderWidth: 0,
                    backgroundColor: "transparent",
                  }}
                  testId={
                    testId !== undefined ? `${testId}-point-${String(point.index)}` : undefined
                  }
                  type="button"
                />
              ))}
            </Box>
          </Box>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
