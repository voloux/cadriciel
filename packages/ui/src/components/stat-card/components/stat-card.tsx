import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAnimatedNumber, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { isFocusFromDescendant } from "../../card/utils/is-focus-from-descendant.js";
import { isNestedInteractiveEvent } from "../../card/utils/is-nested-interactive-event.js";
import { Text } from "../../text/index.js";
import { buildSparklinePath } from "../utils/build-sparkline-path.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";

import type { StatCardProps } from "../types/stat-card-props.js";

const SPARKLINE_WIDTH = 160;
const SPARKLINE_HEIGHT = 44;
const SCRUB_HAPTIC_THROTTLE_MS = 24;
const NUMERIC_STRING_PATTERN = /^([^0-9-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/;

interface SparklinePointerEvent {
  readonly pointerId?: number | undefined;
  readonly clientX: number;
  readonly currentTarget?: unknown;
  readonly stopPropagation?: (() => void) | undefined;
}

interface StatCardKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

interface RectMeasurable {
  readonly getBoundingClientRect: () => { readonly left: number; readonly width: number };
}

function isRectMeasurable(target: unknown): target is RectMeasurable {
  return (
    target !== null &&
    typeof target === "object" &&
    "getBoundingClientRect" in target &&
    typeof target.getBoundingClientRect === "function"
  );
}

function getElementRect(target: unknown): { readonly left: number; readonly width: number } | null {
  if (isRectMeasurable(target)) {
    const rect = target.getBoundingClientRect();
    if (rect.width > 0) {
      return { left: rect.left, width: rect.width };
    }
  }
  return null;
}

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
    onPress,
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
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const scrubbingEnabled = config.interaction.scrubbing.enabled;

  const parsedValue = useMemo(() => parseStatValue(value), [value]);
  const animatedNumeric = useAnimatedNumber(parsedValue.target, {
    disabled: !parsedValue.isNumeric || reducedMotion,
  });
  const displayValue = useMemo(
    () => formatAnimatedStatValue(parsedValue, animatedNumeric),
    [parsedValue, animatedNumeric],
  );

  const [hoveredPointIndex, setHoveredPointIndex] = useState<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [sparklineWidth, setSparklineWidth] = useState<number>(SPARKLINE_WIDTH);
  const [sparklineDrawn, setSparklineDrawn] = useState<boolean>(
    () => reducedMotion || typeof globalThis.requestAnimationFrame !== "function",
  );
  const scrubPointerIdRef = useRef<number | null>(null);
  const lastScrubIndexRef = useRef<number | null>(null);
  const lastScrubHapticMsRef = useRef<number>(0);

  const handleSparklineMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0) {
      setSparklineWidth(Math.max(120, Math.round(rect.width)));
    }
  }, []);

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

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const strokeTone = deltaTone === "neutral" ? "brand" : deltaTone;
  const strokeRamp = schemeTokens.ramps[strokeTone];

  const geometry = useMemo(() => {
    if (sparklineData === undefined || sparklineData.length === 0) {
      return null;
    }
    return buildSparklinePath(sparklineData, sparklineWidth, SPARKLINE_HEIGHT, 4);
  }, [sparklineData, sparklineWidth]);

  const activePoint =
    geometry !== null && hoveredPointIndex !== null
      ? (geometry.points[hoveredPointIndex] ?? null)
      : null;

  const lineCap = config.icons.lineCap;
  const lineJoin = lineCap === "square" ? "miter" : "round";

  const areaPaths = useMemo((): readonly VectorPathCommand[] => {
    if (geometry === null || geometry.areaPath.length === 0) {
      return [];
    }
    return [
      {
        d: geometry.areaPath,
        fill: strokeRamp.step9,
        opacity: sparklineDrawn || reducedMotion ? 0.22 : 0,
        transition: reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      },
    ];
  }, [geometry, strokeRamp.step9, sparklineDrawn, reducedMotion]);

  const linePaths = useMemo((): readonly VectorPathCommand[] => {
    if (geometry === null || geometry.linePath.length === 0) {
      return [];
    }
    const strokeDashLength = Math.max(360, sparklineWidth * 2);
    return [
      {
        d: geometry.linePath,
        fill: "none",
        stroke: strokeRamp.step9,
        strokeWidth: 2,
        strokeLinecap: lineCap,
        strokeLinejoin: lineJoin,
        strokeDasharray: reducedMotion ? undefined : strokeDashLength,
        strokeDashoffset: sparklineDrawn || reducedMotion ? 0 : strokeDashLength,
        transition: reducedMotion
          ? undefined
          : "stroke-dashoffset var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-enter)",
      },
    ];
  }, [
    geometry,
    sparklineWidth,
    strokeRamp.step9,
    lineCap,
    lineJoin,
    sparklineDrawn,
    reducedMotion,
  ]);

  let deltaTrendIcon: "graph-up-arrow" | "graph-down-arrow" | null = null;
  if (delta !== undefined) {
    const trimmedDelta = delta.trim();
    if (deltaTone === "success" || trimmedDelta.startsWith("+")) {
      deltaTrendIcon = "graph-up-arrow";
    } else if (deltaTone === "danger" || trimmedDelta.startsWith("-")) {
      deltaTrendIcon = "graph-down-arrow";
    }
  }

  const handleLeaveSparkline = useCallback((): void => {
    if (scrubPointerIdRef.current !== null) {
      return;
    }
    setHoveredPointIndex(null);
  }, []);

  const updateScrubIndexFromClientX = useCallback(
    (clientX: number, target: unknown): void => {
      if (geometry === null || geometry.points.length === 0) {
        return;
      }
      const rect = getElementRect(target);
      if (rect === null) {
        return;
      }
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const nextIndex = Math.min(
        geometry.points.length - 1,
        Math.max(0, Math.round(ratio * (geometry.points.length - 1))),
      );
      if (nextIndex !== lastScrubIndexRef.current) {
        lastScrubIndexRef.current = nextIndex;
        setHoveredPointIndex(nextIndex);
        const now = Date.now();
        if (now - lastScrubHapticMsRef.current >= SCRUB_HAPTIC_THROTTLE_MS) {
          lastScrubHapticMsRef.current = now;
          tactile.trigger("selection");
        }
      }
    },
    [geometry, tactile],
  );

  const handleSparklinePointerDown = useCallback(
    (event: SparklinePointerEvent): void => {
      if (!scrubbingEnabled || geometry === null || geometry.points.length === 0) {
        return;
      }
      event.stopPropagation?.();
      scrubPointerIdRef.current = event.pointerId ?? 0;
      lastScrubIndexRef.current = null;
      setIsScrubbing(true);
      safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);
      updateScrubIndexFromClientX(event.clientX, event.currentTarget);
    },
    [geometry, scrubbingEnabled, updateScrubIndexFromClientX],
  );

  const handleSparklinePointerMove = useCallback(
    (event: SparklinePointerEvent): void => {
      if (scrubPointerIdRef.current !== (event.pointerId ?? 0)) {
        return;
      }
      updateScrubIndexFromClientX(event.clientX, event.currentTarget);
    },
    [updateScrubIndexFromClientX],
  );

  const endSparklineScrub = useCallback((event: SparklinePointerEvent): void => {
    if (scrubPointerIdRef.current !== (event.pointerId ?? 0)) {
      return;
    }
    scrubPointerIdRef.current = null;
    lastScrubIndexRef.current = null;
    setIsScrubbing(false);
    safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
  }, []);

  const [cardFocused, setCardFocused] = useState(false);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const handleCardPress = useCallback((): void => {
    if (onPress === undefined) {
      return;
    }
    tactile.trigger("selection");
    onPress();
  }, [onPress, tactile]);

  const handleCardKeyDown = useCallback(
    (event: StatCardKeyEvent): void => {
      // Enter / Space on a sparkline point belongs to that point, not to the card.
      if (onPress === undefined || isNestedInteractiveEvent(event)) {
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleCardPress();
      }
    },
    [handleCardPress, onPress],
  );

  const cardStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2.5"] ?? 10,
      padding: tokens.spacing["4"] ?? 16,
      boxSizing: "border-box",
      width: "100%",
      ...(onPress !== undefined ? { cursor: "pointer" } : {}),
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [onPress, tokens.spacing, style]);

  let sparklineCursor: PrimitiveStyle["cursor"];
  if (scrubbingEnabled) {
    sparklineCursor = isScrubbing ? "grabbing" : "ew-resize";
  }

  return (
    <Box
      ariaLabel={ariaLabel ?? label}
      as="article"
      id={id}
      onBlur={
        onPress !== undefined
          ? () => {
              setCardFocused(false);
            }
          : undefined
      }
      onClick={onPress !== undefined ? handleCardPress : undefined}
      onFocus={
        onPress !== undefined
          ? (...args: readonly unknown[]) => {
              setCardFocused(
                !isFocusFromDescendant(args[0]) && focusModality.shouldShowFocusRing(),
              );
            }
          : undefined
      }
      onKeyDown={onPress !== undefined ? handleCardKeyDown : undefined}
      ref={ref}
      role={onPress !== undefined ? "button" : undefined}
      // The surface draws the configured focus ring in place of the browser outline.
      style={{ width: "100%", outlineStyle: onPress !== undefined ? "none" : undefined }}
      tabIndex={onPress !== undefined ? 0 : undefined}
      testId={testId}
    >
      <SurfaceFrame
        emphasis={config.defaults.card.emphasis}
        focused={cardFocused}
        radius={tokens.radii[config.defaults.card.radius]}
        style={cardStyle}
        tier={config.defaults.card.tier}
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
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.displaySm.fontSize,
              lineHeight: `${String(tokens.typography.displaySm.lineHeight)}px`,
              fontWeight: resolveFontWeight(config.typography.weights.bold),
              letterSpacing: "-0.025em",
              fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
              color: schemeTokens.foreground,
            }}
            testId={testId !== undefined ? `${testId}-value` : undefined}
          >
            {displayValue}
          </TextPrimitive>

          {delta !== undefined ? (
            <SurfaceFrame
              as="span"
              emphasis="soft"
              radius={tokens.radii.full}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                paddingInline: 8,
                height: 22,
              }}
              tier="base"
              tone={deltaTone}
            >
              {deltaTrendIcon !== null ? (
                <Icon
                  color={schemeTokens.ramps[deltaTone].step11}
                  name={deltaTrendIcon}
                  size={12}
                />
              ) : null}
              <Text
                size="xs"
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

        {geometry !== null && linePaths.length > 0 ? (
          <MeasuredView
            onMeasure={handleSparklineMeasure}
            style={{ width: "100%", height: SPARKLINE_HEIGHT }}
          >
            <Box
              onClick={
                onPress !== undefined
                  ? (event) => {
                      event.stopPropagation();
                    }
                  : undefined
              }
              onLostPointerCapture={endSparklineScrub}
              onPointerCancel={endSparklineScrub}
              onPointerDown={handleSparklinePointerDown}
              onPointerLeave={handleLeaveSparkline}
              onPointerMove={handleSparklinePointerMove}
              onPointerUp={endSparklineScrub}
              style={{
                position: "relative",
                width: "100%",
                height: SPARKLINE_HEIGHT,
                touchAction: scrubbingEnabled ? "none" : undefined,
                cursor: sparklineCursor,
              }}
              testId={testId !== undefined ? `${testId}-sparkline` : undefined}
            >
              {areaPaths.length > 0 ? (
                <Box
                  ariaHidden
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    maskImage:
                      "linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0) 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0) 100%)",
                  }}
                >
                  <VectorCanvas
                    ariaHidden
                    height={SPARKLINE_HEIGHT}
                    paths={areaPaths}
                    style={{ width: "100%", height: SPARKLINE_HEIGHT, display: "block" }}
                    viewBox={`0 0 ${String(sparklineWidth)} ${String(SPARKLINE_HEIGHT)}`}
                    width={sparklineWidth}
                  />
                </Box>
              ) : null}
              <VectorCanvas
                ariaLabel={sparklineLabel ?? `${label} trend`}
                height={SPARKLINE_HEIGHT}
                paths={linePaths}
                role="img"
                style={{ width: "100%", height: SPARKLINE_HEIGHT, display: "block" }}
                testId={testId !== undefined ? `${testId}-sparkline-svg` : undefined}
                viewBox={`0 0 ${String(sparklineWidth)} ${String(SPARKLINE_HEIGHT)}`}
                width={sparklineWidth}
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
              <Box
                // The chart is drawn left-to-right in every locale; keep the hit targets in
                // the same order as the points they describe.
                dir="ltr"
                style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "row" }}
              >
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
          </MeasuredView>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
