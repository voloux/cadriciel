import { useCallback, useEffect, useMemo, useRef } from "react";

import { NestedEventGuard, useMvcController } from "@voloux/ui/core";
import { useAnimatedNumber, useReducedMotion, useSupportsCssMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BoxStyleResolver,
  ComponentTokenOverrideResolver,
  DomInteractionController,
  FontWeightStyleResolver,
  PaintStyleResolver,
  PillRadiusResolver,
  PressTarget,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { Text } from "../../text/index.js";
import { SPARKLINE_HEIGHT } from "../constants/sparkline_height.js";
import { StatCardController } from "../controllers/stat_card_controller.js";
import { StatCardStyleResolver } from "../styles/stat_card_style_resolver.js";
import { buildSparklinePath } from "../utils/build_sparkline_path.js";
import { formatAnimatedStatValue } from "../utils/format_animated_stat_value.js";
import { parseStatValue } from "../utils/parse_stat_value.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";

import type { ContentPressEvent } from "../../card/index.js";
import type { SparklinePointerEvent } from "../types/sparkline_pointer_event.js";
import type { StatCardProps } from "../types/stat_card_props.js";
import type { StatCardState } from "../types/stat_card_state.js";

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
  const { emphasis, tier } = config.defaults.card;
  const given = useMemo(() => PaintStyleResolver.split(style), [style]);
  const fill =
    given.fill ?? ComponentTokenOverrideResolver.resolveColorToken(config.defaults.tokens.cardBg);
  const { activeTokens: schemeTokens } = useSurfaceContent({ tier, emphasis, fill });
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const supportsCssMotion = useSupportsCssMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const scrubbingEnabled = config.interaction.scrubbing.enabled;
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<StatCardState, StatCardController>(
    () => new StatCardController({ initialDrawn: reducedMotion || !supportsCssMotion }),
  );

  const parsedValue = useMemo(() => parseStatValue(value), [value]);
  const animatedNumeric = useAnimatedNumber(parsedValue.target, {
    disabled: !parsedValue.isNumeric || reducedMotion,
  });
  const displayValue = useMemo(
    () => formatAnimatedStatValue(parsedValue, animatedNumeric),
    [parsedValue, animatedNumeric],
  );

  const handleSparklineMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleSparklineMeasure(rect);
    },
    [controller],
  );

  useEffect(() => {
    if (
      reducedMotion ||
      state.sparklineDrawn ||
      typeof globalThis.requestAnimationFrame !== "function"
    ) {
      return undefined;
    }
    const rafId = globalThis.requestAnimationFrame(() => {
      controller.markSparklineDrawn();
    });
    return () => {
      globalThis.cancelAnimationFrame(rafId);
    };
  }, [controller, reducedMotion, state.sparklineDrawn]);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const strokeTone = deltaTone === "neutral" ? "brand" : deltaTone;
  const strokeRamp = schemeTokens.ramps[strokeTone];

  const geometry = useMemo(() => {
    if (sparklineData === undefined || sparklineData.length === 0) {
      return null;
    }
    return buildSparklinePath(sparklineData, state.sparklineWidth, SPARKLINE_HEIGHT, 4);
  }, [sparklineData, state.sparklineWidth]);

  const pointCount = geometry?.points.length ?? 0;
  const activePoint =
    geometry !== null && state.hoveredPointIndex !== null
      ? (geometry.points[state.hoveredPointIndex] ?? null)
      : null;
  const pointRefs = useRef<unknown[]>([]);
  // Tab enters the sparkline at its latest value.
  const activePointIndex = activePoint?.index ?? pointCount - 1;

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
        opacity: state.sparklineDrawn || reducedMotion ? 0.22 : 0,
        transition: reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      },
    ];
  }, [geometry, strokeRamp.step9, state.sparklineDrawn, reducedMotion]);

  const linePaths = useMemo((): readonly VectorPathCommand[] => {
    if (geometry === null || geometry.linePath.length === 0) {
      return [];
    }
    const strokeDashLength = Math.max(360, state.sparklineWidth * 2);
    return [
      {
        d: geometry.linePath,
        fill: "none",
        stroke: strokeRamp.step9,
        strokeWidth: 2,
        strokeLinecap: lineCap,
        strokeLinejoin: lineJoin,
        strokeDasharray: reducedMotion ? undefined : strokeDashLength,
        strokeDashoffset: state.sparklineDrawn || reducedMotion ? 0 : strokeDashLength,
        transition: reducedMotion
          ? undefined
          : "stroke-dashoffset var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-enter)",
      },
    ];
  }, [
    geometry,
    state.sparklineWidth,
    strokeRamp.step9,
    lineCap,
    lineJoin,
    state.sparklineDrawn,
    reducedMotion,
  ]);

  const deltaTrendIcon = StatCardStyleResolver.resolveDeltaTrendIcon(delta, deltaTone);

  const handleLeaveSparkline = useCallback((): void => {
    controller.handleLeaveSparkline();
  }, [controller]);

  const handleSparklinePointerDown = useCallback(
    (event: SparklinePointerEvent): void => {
      controller.handleSparklinePointerDown(event, pointCount, scrubbingEnabled, tactile.trigger);
    },
    [controller, pointCount, scrubbingEnabled, tactile.trigger],
  );

  const handleSparklinePointerMove = useCallback(
    (event: SparklinePointerEvent): void => {
      controller.handleSparklinePointerMove(event, pointCount, tactile.trigger);
    },
    [controller, pointCount, tactile.trigger],
  );

  const endSparklineScrub = useCallback(
    (event: SparklinePointerEvent): void => {
      controller.endSparklineScrub(event);
    },
    [controller],
  );

  const handleCardPress = useCallback((): void => {
    controller.handleCardPress(onPress, tactile.trigger);
  }, [controller, onPress, tactile.trigger]);

  const handleCardClick = useCallback(
    (event: ContentPressEvent): void => {
      controller.handleCardClick(event, onPress, tactile.trigger);
    },
    [controller, onPress, tactile.trigger],
  );

  const handleCardPointerDown = useCallback(
    (event: ContentPressEvent): void => {
      controller.handleCardPointerDown(event);
    },
    [controller],
  );

  const box = useMemo(() => BoxStyleResolver.split(style), [style]);
  const cardStyle = useMemo(
    () =>
      StatCardStyleResolver.resolveCardStyle({
        interactive: onPress !== undefined,
        tokens,
        style: box.surface,
      }),
    [onPress, tokens, box],
  );

  let sparklineCursor: PrimitiveStyle["cursor"];
  if (scrubbingEnabled) {
    sparklineCursor = state.isScrubbing ? "grabbing" : "ew-resize";
  }

  return (
    <Box
      ariaLabel={ariaLabel ?? label}
      as="article"
      dataAttributes={onPress !== undefined ? NestedEventGuard.PRESS_AREA : undefined}
      id={id}
      onClick={onPress !== undefined ? handleCardClick : undefined}
      onPointerDown={onPress !== undefined ? handleCardPointerDown : undefined}
      ref={ref}
      // The card fills the height of its row, so cards side by side end on one line.
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        ...BoxStyleResolver.resolveFullWidth(box.outer),
        ...box.outer,
      }}
      testId={testId}
    >
      {onPress !== undefined ? (
        <PressTarget
          ariaLabel={ariaLabel ?? `${label}: ${String(value)}`}
          onBlur={() => {
            controller.handleCardBlur();
          }}
          onFocus={() => {
            controller.handleCardFocus(focusModality.shouldShowFocusRing());
          }}
          onPress={handleCardPress}
          ref={controller.setButton}
          testId={testId !== undefined ? `${testId}-interactive` : undefined}
        />
      ) : null}
      <SurfaceFrame
        emphasis={emphasis}
        fill={fill}
        focused={state.cardFocused}
        radius={ComponentTokenOverrideResolver.parseRadiusToken(
          config.defaults.tokens.cardRadius,
          tokens.radii[config.defaults.card.radius],
        )}
        style={cardStyle}
        tier={tier}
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
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
              color: schemeTokens.foregroundMuted,
              ...UiLabelStyleResolver.resolve(config),
            }}
            testId={testId !== undefined ? `${testId}-label` : undefined}
          >
            {label}
          </TextPrimitive>

          {activePoint !== null ? (
            <SurfaceFrame
              as="span"
              distinct
              emphasis="soft"
              radius={tokens.radii.sm}
              style={{
                display: "inline-flex",
                alignItems: "center",
                paddingInline: tokens.spacing["1.5"] ?? 6,
                height: TextScaleResolver.resolveRoom(tokens, 20),
              }}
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
              fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.bold),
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
              distinct
              emphasis="soft"
              radius={PillRadiusResolver.resolveBadge(tokens)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                height: TextScaleResolver.resolveRoom(tokens, 22),
              }}
              tier="base"
              tone={deltaTone}
            >
              {deltaTrendIcon !== null ? (
                <Icon
                  color={schemeTokens.ramps[deltaTone].step11}
                  name={deltaTrendIcon}
                  size="xs"
                />
              ) : null}
              <Text
                size="xs"
                testId={testId !== undefined ? `${testId}-delta` : undefined}
                tone={deltaTone}
                weight="semibold"
              >
                <TextPrimitive as="span" dir="auto">
                  {delta}
                </TextPrimitive>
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
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
                    viewBox={`0 0 ${String(state.sparklineWidth)} ${String(SPARKLINE_HEIGHT)}`}
                    width={state.sparklineWidth}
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
                viewBox={`0 0 ${String(state.sparklineWidth)} ${String(SPARKLINE_HEIGHT)}`}
                width={state.sparklineWidth}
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
                dir="ltr"
                onKeyDown={(event) => {
                  const next = StatCardController.resolvePointIndexForKey(
                    event.key,
                    activePointIndex,
                    geometry.points.length,
                  );
                  if (next !== null) {
                    event.preventDefault();
                    DomInteractionController.focusDomElement(pointRefs.current[next]);
                  }
                }}
                style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "row" }}
              >
                {geometry.points.map((point) => (
                  <PressablePrimitive
                    ariaLabel={`Data point ${String(point.index + 1)}: ${String(point.value)}`}
                    key={`${String(point.index)}-${String(point.value)}`}
                    onBlur={handleLeaveSparkline}
                    onFocus={() => {
                      controller.setHoveredPointIndex(point.index);
                    }}
                    onHoverIn={() => {
                      controller.setHoveredPointIndex(point.index);
                    }}
                    onPress={() => {
                      controller.setHoveredPointIndex(point.index);
                    }}
                    ref={(element) => {
                      pointRefs.current[point.index] = element;
                    }}
                    style={{
                      flex: 1,
                      height: "100%",
                      padding: 0,
                      margin: 0,
                      borderWidth: 0,
                      backgroundColor: "transparent",
                    }}
                    tabIndex={point.index === activePointIndex ? 0 : -1}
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
