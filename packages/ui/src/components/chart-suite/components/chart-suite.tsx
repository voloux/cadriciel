import { useCallback, useEffect, useMemo, useState } from "react";

import { computeChartScales } from "@voloux/core";
import { usePresence, useReducedMotion } from "@voloux/motion";
import {
  Box,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildChartPaths } from "../utils/build-chart-paths.js";
import { hitTestChartPoint } from "../utils/hit-test-chart-point.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/core";
import type { PrimitiveStyle } from "@voloux/primitives";

import type { ChartSuiteProps } from "../types/chart-suite-props.js";

interface StagePointerPos {
  readonly x: number;
  readonly y: number;
}

interface StagePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget?:
    | {
        readonly getBoundingClientRect?: () => {
          readonly left: number;
          readonly top: number;
          readonly width: number;
          readonly height: number;
        };
      }
    | undefined;
}

const DEFAULT_STAGE_WIDTH = 360;
const ESTIMATED_TOOLTIP_WIDTH = 148;
const TOOLTIP_OFFSET = 12;
const TOOLTIP_EDGE_PADDING = 4;

export function ChartSuite(props: ChartSuiteProps): ReactElement {
  const {
    type,
    series,
    width: explicitWidth,
    height = 200,
    title,
    showLegend = type !== "sparkline",
    showDataTableToggle = type !== "sparkline",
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

  const [hiddenIds, setHiddenIds] = useState<readonly string[]>([]);
  const [hoveredSeriesId, setHoveredSeriesId] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [lastHoveredIndex, setLastHoveredIndex] = useState<number | null>(null);
  const [pointerPos, setPointerPos] = useState<StagePointerPos | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(DEFAULT_STAGE_WIDTH);
  const [showTable, setShowTable] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(() => reducedMotion);

  useEffect(() => {
    if (mounted) {
      return undefined;
    }
    if (typeof globalThis.requestAnimationFrame === "function") {
      const rafId = globalThis.requestAnimationFrame(() => {
        setMounted(true);
      });
      return () => {
        if (typeof globalThis.cancelAnimationFrame === "function") {
          globalThis.cancelAnimationFrame(rafId);
        }
      };
    }
    const timerId = setTimeout(() => {
      setMounted(true);
    }, 0);
    return () => {
      clearTimeout(timerId);
    };
  }, [mounted]);

  const effectiveWidth = explicitWidth ?? (measuredWidth > 0 ? measuredWidth : DEFAULT_STAGE_WIDTH);

  const handleStageMeasure = useCallback((rect: BoundingRect): void => {
    if (rect.width > 0) {
      setMeasuredWidth(Math.round(rect.width));
    }
  }, []);

  const palette = useMemo(
    () => [
      schemeTokens.ramps.brand.step9,
      schemeTokens.ramps.secondary.step9,
      schemeTokens.ramps.accent.step9,
      schemeTokens.ramps.success.step9,
      schemeTokens.ramps.warning.step9,
      schemeTokens.ramps.danger.step9,
      schemeTokens.ramps.info.step9,
    ],
    [schemeTokens.ramps],
  );

  const visibleSeries = useMemo(
    () => series.filter((s) => !hiddenIds.includes(s.id)),
    [series, hiddenIds],
  );

  const toggleSeries = useCallback((seriesId: string): void => {
    setHiddenIds((prev) =>
      prev.includes(seriesId) ? prev.filter((item) => item !== seriesId) : [...prev, seriesId],
    );
  }, []);

  const toggleTable = useCallback((): void => {
    setShowTable((prev) => !prev);
  }, []);

  const categories = useMemo(() => {
    const first = visibleSeries[0] ?? series[0];
    if (first === undefined) {
      return [];
    }
    return first.data.map((pt) => pt.label);
  }, [visibleSeries, series]);

  const paths = useMemo(
    () =>
      buildChartPaths({
        type,
        series: visibleSeries,
        palette,
        width: effectiveWidth,
        height,
        gridColor: schemeTokens.borderSubtle,
        crosshairColor: schemeTokens.foregroundMuted,
        activeIndex: hoveredIndex,
        mounted,
        reducedMotion,
      }),
    [
      type,
      visibleSeries,
      palette,
      effectiveWidth,
      height,
      schemeTokens.borderSubtle,
      schemeTokens.foregroundMuted,
      hoveredIndex,
      mounted,
      reducedMotion,
    ],
  );

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      width: type === "sparkline" && explicitWidth !== undefined ? explicitWidth : "100%",
      boxSizing: "border-box",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }, [tokens.spacing, type, explicitWidth, style]);

  const handleStagePointerMove = useCallback(
    (event: StagePointerEvent): void => {
      if (type === "sparkline") {
        return;
      }
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
        return;
      }
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      setPointerPos({ x, y });
      const hitIdx = hitTestChartPoint({
        type,
        series: visibleSeries,
        width: effectiveWidth,
        height,
        pointerX: x,
        pointerY: y,
      });
      setHoveredIndex(hitIdx);
      if (hitIdx !== null) {
        setLastHoveredIndex(hitIdx);
      }
    },
    [type, visibleSeries, effectiveWidth, height],
  );

  const handleStagePointerLeave = useCallback((): void => {
    setHoveredIndex(null);
    setPointerPos(null);
  }, []);

  const activateCategoryByIndex = useCallback(
    (idx: number): void => {
      setHoveredIndex(idx);
      setLastHoveredIndex(idx);
      const count = Math.max(1, categories.length);
      const anchorX = 24 + ((idx + 0.5) / count) * Math.max(10, effectiveWidth - 48);
      setPointerPos({ x: anchorX, y: Math.round(height * 0.25) });
    },
    [categories.length, effectiveWidth, height],
  );

  const isGeometryHitTest = type === "pie" || type === "donut" || type === "scatter";

  const tooltipPosition = useMemo((): { readonly left: number; readonly top: number } => {
    const tooltipH = 28 + visibleSeries.length * 20;
    let anchorX = effectiveWidth / 2;
    if (pointerPos !== null) {
      anchorX = pointerPos.x;
    } else if (hoveredIndex !== null) {
      anchorX =
        24 +
        ((hoveredIndex + 0.5) / Math.max(1, categories.length)) * Math.max(10, effectiveWidth - 48);
    }
    const anchorY = pointerPos !== null ? pointerPos.y : height * 0.25;

    let left = anchorX + TOOLTIP_OFFSET;
    if (left + ESTIMATED_TOOLTIP_WIDTH > effectiveWidth - TOOLTIP_EDGE_PADDING) {
      left = anchorX - ESTIMATED_TOOLTIP_WIDTH - TOOLTIP_OFFSET;
    }
    const maxLeft = Math.max(
      TOOLTIP_EDGE_PADDING,
      effectiveWidth - ESTIMATED_TOOLTIP_WIDTH - TOOLTIP_EDGE_PADDING,
    );
    left = Math.max(TOOLTIP_EDGE_PADDING, Math.min(maxLeft, Math.round(left)));

    let top = anchorY + TOOLTIP_OFFSET;
    if (top + tooltipH > height - TOOLTIP_EDGE_PADDING) {
      top = anchorY - tooltipH - TOOLTIP_OFFSET;
    }
    const maxTop = Math.max(TOOLTIP_EDGE_PADDING, height - tooltipH - TOOLTIP_EDGE_PADDING);
    top = Math.max(TOOLTIP_EDGE_PADDING, Math.min(maxTop, Math.round(top)));

    return { left, top };
  }, [pointerPos, hoveredIndex, categories.length, visibleSeries.length, effectiveWidth, height]);

  const isCartesian = type === "bar" || type === "line" || type === "area" || type === "scatter";

  const yTicks = useMemo((): readonly number[] => {
    if (!isCartesian || visibleSeries.length === 0) {
      return [];
    }
    const values: number[] = [];
    for (const s of visibleSeries) {
      for (const pt of s.data) {
        values.push(pt.value);
      }
    }
    if (values.length === 0) {
      return [];
    }
    const scale = computeChartScales({
      values,
      range: [height - 16, 16],
      includeZero: type === "bar" || type === "area",
    });
    return [...scale.ticks].toReversed();
  }, [isCartesian, visibleSeries, height, type]);

  const hoveredLabel = hoveredIndex !== null ? categories[hoveredIndex] : undefined;
  const isTooltipActive =
    hoveredIndex !== null && hoveredLabel !== undefined && visibleSeries.length > 0;
  const tooltipPresence = usePresence(isTooltipActive, { exitDurationMs: 140, reducedMotion });
  const displayTooltipIndex = hoveredIndex ?? lastHoveredIndex;
  const displayTooltipLabel =
    displayTooltipIndex !== null ? categories[displayTooltipIndex] : undefined;
  const isTooltipVisible = tooltipPresence.phase === "entered";

  const stageContent = (
    <Box
      onPointerLeave={handleStagePointerLeave}
      onPointerMove={handleStagePointerMove}
      style={{ position: "relative", width: effectiveWidth, height }}
      testId={testId !== undefined ? `${testId}-stage` : undefined}
    >
      <VectorCanvas
        ariaLabel={ariaLabel ?? `${type} chart visualization`}
        height={height}
        paths={paths}
        role="img"
        testId={testId !== undefined ? `${testId}-canvas` : undefined}
        width={effectiveWidth}
      />

      {type !== "sparkline" && categories.length > 0 ? (
        <Box style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "row" }}>
          {categories.map((cat, idx) => (
            <PressablePrimitive
              ariaLabel={`Inspect ${cat}`}
              key={`${cat}-${String(idx)}`}
              onFocus={() => {
                activateCategoryByIndex(idx);
              }}
              onHoverIn={
                isGeometryHitTest
                  ? undefined
                  : (): void => {
                      activateCategoryByIndex(idx);
                    }
              }
              onPress={() => {
                activateCategoryByIndex(idx);
              }}
              style={{
                flex: 1,
                height: "100%",
                backgroundColor: "transparent",
                borderWidth: 0,
                padding: 0,
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-slice-${String(idx)}` : undefined}
              type="button"
            />
          ))}
        </Box>
      ) : null}

      {tooltipPresence.isMounted &&
      displayTooltipIndex !== null &&
      displayTooltipLabel !== undefined &&
      visibleSeries.length > 0 ? (
        <SurfaceFrame
          radius={tokens.radii.sm}
          role="tooltip"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            transform: `translate3d(${String(tooltipPosition.left)}px, ${String(tooltipPosition.top)}px, 0) scale(${isTooltipVisible ? "1" : "0.96"})`,
            opacity: isTooltipVisible ? 1 : 0,
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            padding: tokens.spacing["2"] ?? 8,
            display: "flex",
            flexDirection: "column",
            gap: 4,
            pointerEvents: "none",
          }}
          testID={testId !== undefined ? `${testId}-tooltip` : undefined}
          tier="floating"
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {displayTooltipLabel}
          </TextPrimitive>
          {visibleSeries.map((s, sIdx) => {
            const pt = s.data[displayTooltipIndex];
            if (pt === undefined) {
              return null;
            }
            const seriesColor =
              s.color ?? palette[sIdx % palette.length] ?? schemeTokens.ramps.brand.step9;
            return (
              <Box
                key={s.id}
                style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <Box
                  ariaHidden
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: tokens.radii.full,
                    backgroundColor: seriesColor,
                    flexShrink: 0,
                  }}
                />
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.mono.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {`${s.label}: ${String(pt.value)}`}
                </TextPrimitive>
              </Box>
            );
          })}
        </SurfaceFrame>
      ) : null}
    </Box>
  );

  return (
    <Box
      ariaLabel={ariaLabel ?? (title !== undefined ? `${title} (${type} chart)` : `${type} chart`)}
      id={id}
      ref={ref}
      role="region"
      style={rootStyle}
      testId={testId}
    >
      {title !== undefined || showDataTableToggle ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          {title !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: tokens.typography.sm.fontSize,
                fontWeight: resolveFontWeight(config.typography.weights.semibold),
                color: schemeTokens.foreground,
              }}
              testId={testId !== undefined ? `${testId}-title` : undefined}
            >
              {title}
            </TextPrimitive>
          ) : (
            <Box />
          )}

          {showDataTableToggle ? (
            <PressablePrimitive
              ariaLabel={showTable ? "Show chart view" : "Show accessible data table"}
              ariaPressed={showTable}
              onPress={toggleTable}
              style={{
                paddingInline: tokens.spacing["2.5"] ?? 10,
                height: 28,
                borderRadius: tokens.radii.sm,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderSubtle,
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
                display: "inline-flex",
                alignItems: "center",
                cursor: "pointer",
              }}
              testId={testId !== undefined ? `${testId}-table-toggle` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.sans.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  color: schemeTokens.foreground,
                }}
              >
                {showTable ? "Chart view" : "Data table"}
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>
      ) : null}

      {showTable ? (
        <Box
          ariaLabel={title !== undefined ? `${title} data table` : "Chart data table"}
          role="table"
          style={{
            display: "flex",
            flexDirection: "column",
            borderWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.borderSubtle,
            borderRadius: tokens.radii.md,
            overflow: "hidden",
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
          }}
          testId={testId !== undefined ? `${testId}-data-table` : undefined}
        >
          <Box
            role="row"
            style={{
              display: "flex",
              flexDirection: "row",
              backgroundColor: schemeTokens.ramps.neutral.step3,
              padding: tokens.spacing["2"] ?? 8,
              gap: tokens.spacing["3"] ?? 12,
            }}
          >
            <Box role="columnheader" style={{ flex: 1 }}>
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.sans.join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.foreground,
                }}
              >
                Category
              </TextPrimitive>
            </Box>
            {visibleSeries.map((s) => (
              <Box key={s.id} role="columnheader" style={{ flex: 1 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: schemeTokens.foreground,
                  }}
                >
                  {s.label}
                </TextPrimitive>
              </Box>
            ))}
          </Box>

          {categories.map((cat, idx) => (
            <Box
              key={`${cat}-${String(idx)}`}
              role="row"
              style={{
                display: "flex",
                flexDirection: "row",
                padding: tokens.spacing["2"] ?? 8,
                gap: tokens.spacing["3"] ?? 12,
                borderTopWidth: 1,
                borderStyle: "solid",
                borderTopColor: schemeTokens.borderSubtle,
              }}
            >
              <Box role="cell" style={{ flex: 1 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foreground,
                  }}
                >
                  {cat}
                </TextPrimitive>
              </Box>
              {visibleSeries.map((s) => {
                const pt = s.data[idx];
                return (
                  <Box key={s.id} role="cell" style={{ flex: 1 }}>
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: config.typography.fontFamily.mono.join(", "),
                        fontSize: tokens.typography.xs.fontSize,
                        color: schemeTokens.foreground,
                      }}
                    >
                      {pt !== undefined ? String(pt.value) : "—"}
                    </TextPrimitive>
                  </Box>
                );
              })}
            </Box>
          ))}
        </Box>
      ) : (
        <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Box style={{ display: "flex", flexDirection: "row", alignItems: "stretch", gap: 6 }}>
            {isCartesian && yTicks.length > 0 ? (
              <Box
                ariaHidden
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  paddingBlock: 12,
                  minWidth: 32,
                  textAlign: "right",
                }}
                testId={testId !== undefined ? `${testId}-y-axis` : undefined}
              >
                {yTicks.map((tick) => (
                  <TextPrimitive
                    as="span"
                    key={String(tick)}
                    style={{
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: 10,
                      color: schemeTokens.foregroundMuted,
                      lineHeight: 1,
                    }}
                  >
                    {String(Math.round(tick * 100) / 100)}
                  </TextPrimitive>
                ))}
              </Box>
            ) : null}

            {explicitWidth === undefined ? (
              <MeasuredView
                onMeasure={handleStageMeasure}
                style={{ flex: 1, minWidth: 0, width: "100%" }}
              >
                {stageContent}
              </MeasuredView>
            ) : (
              stageContent
            )}
          </Box>

          {isCartesian && categories.length > 0 ? (
            <Box
              ariaHidden
              style={{
                display: "flex",
                flexDirection: "row",
                justifyContent: "space-between",
                width: effectiveWidth,
                marginLeft: yTicks.length > 0 ? 38 : 0,
                paddingInline: 24,
                boxSizing: "border-box",
              }}
              testId={testId !== undefined ? `${testId}-x-axis` : undefined}
            >
              {categories.map((cat, idx) => (
                <TextPrimitive
                  as="span"
                  key={`${cat}-${String(idx)}`}
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: 10,
                    color: schemeTokens.foregroundMuted,
                    textAlign: "center",
                  }}
                >
                  {cat}
                </TextPrimitive>
              ))}
            </Box>
          ) : null}
        </Box>
      )}

      {showLegend && series.length > 0 ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            gap: tokens.spacing["2"] ?? 8,
          }}
          testId={testId !== undefined ? `${testId}-legend` : undefined}
        >
          {series.map((s, idx) => {
            const isHidden = hiddenIds.includes(s.id);
            const isDimmedByHover =
              hoveredSeriesId !== null && hoveredSeriesId !== s.id && !isHidden;
            const swatchColor =
              s.color ?? palette[idx % palette.length] ?? schemeTokens.ramps.brand.step9;
            return (
              <PressablePrimitive
                ariaLabel={`Toggle series ${s.label}`}
                ariaPressed={!isHidden}
                key={s.id}
                onHoverIn={() => {
                  if (!isHidden) {
                    setHoveredSeriesId(s.id);
                  }
                }}
                onHoverOut={() => {
                  setHoveredSeriesId((prev) => (prev === s.id ? null : prev));
                }}
                onPress={() => {
                  toggleSeries(s.id);
                }}
                style={{
                  display: "inline-flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingInline: 8,
                  paddingBlock: 4,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderSubtle,
                  backgroundColor: schemeTokens.canvas,
                  opacity: isHidden || isDimmedByHover ? 0.45 : 1,
                  transition: reducedMotion
                    ? undefined
                    : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  cursor: "pointer",
                }}
                testId={testId !== undefined ? `${testId}-legend-${s.id}` : undefined}
                type="button"
              >
                <Box
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: tokens.radii.full,
                    backgroundColor: swatchColor,
                  }}
                />
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foreground,
                  }}
                >
                  {s.label}
                </TextPrimitive>
              </PressablePrimitive>
            );
          })}
        </Box>
      ) : null}
    </Box>
  );
}
