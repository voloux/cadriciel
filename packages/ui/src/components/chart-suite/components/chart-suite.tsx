import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { computeChartScales } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildChartPaths } from "../utils/build-chart-paths.js";
import { hitTestChartPoint } from "../utils/hit-test-chart-point.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ChartSuiteProps } from "../types/chart-suite-props.js";

interface StagePointerPos {
  readonly x: number;
  readonly y: number;
}

interface StagePointerEvent {
  readonly clientX: number;
  readonly clientY: number;
  readonly pointerId?: number | undefined;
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

interface StageKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}

const DEFAULT_STAGE_WIDTH = 360;
const ESTIMATED_TOOLTIP_WIDTH = 148;
const TOOLTIP_OFFSET = 12;
const TOOLTIP_EDGE_PADDING = 4;
const HAPTIC_THROTTLE_MS = 45;
const SUMMARY_SERIES_LIMIT = 4;

function formatChartValue(value: number): string {
  return Number.isFinite(value) ? String(value) : "\u2014";
}

export function ChartSuite(props: ChartSuiteProps): ReactElement {
  const {
    type,
    series,
    width: explicitWidth,
    height = 200,
    title,
    showLegend = type !== "sparkline",
    showDataTableToggle = type !== "sparkline",
    onBrushChange,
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
  const isRtl = config.layout.direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const scrubbingEnabled = config.interaction.scrubbing.enabled;

  const [hiddenIds, setHiddenIds] = useState<readonly string[]>([]);
  const [hoveredSeriesId, setHoveredSeriesId] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [lastHoveredIndex, setLastHoveredIndex] = useState<number | null>(null);
  const [pointerPos, setPointerPos] = useState<StagePointerPos | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(DEFAULT_STAGE_WIDTH);
  const [showTable, setShowTable] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(() => reducedMotion);
  const [brushRange, setBrushRange] = useState<readonly [number, number] | null>(null);

  const dragPointerIdRef = useRef<number | null>(null);
  const brushAnchorRef = useRef<number | null>(null);
  // Mirrors `brushRange` so the pointer-up handler reports the range of the last move even when
  // that move's state update has not rendered yet.
  const brushRangeRef = useRef<readonly [number, number] | null>(null);
  const lastHapticIndexRef = useRef<number | null>(null);
  const lastHapticTimeRef = useRef<number>(0);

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
      schemeTokens.ramps.info.step9,
      schemeTokens.ramps.brand.step11,
      schemeTokens.ramps.secondary.step7,
      schemeTokens.ramps.accent.step11,
      schemeTokens.ramps.neutral.step9,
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
        sliceSeparatorColor: schemeTokens.canvas,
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
      schemeTokens.canvas,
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

  const emitThrottledSelectionHaptic = useCallback(
    (nextIndex: number | null): void => {
      if (nextIndex === null || nextIndex === lastHapticIndexRef.current) {
        return;
      }
      const now = Date.now();
      if (now - lastHapticTimeRef.current >= HAPTIC_THROTTLE_MS) {
        lastHapticTimeRef.current = now;
        lastHapticIndexRef.current = nextIndex;
        tactile.trigger("selection");
      }
    },
    [tactile],
  );

  const hitTestFromEvent = useCallback(
    (
      event: StagePointerEvent,
    ): { readonly pos: StagePointerPos; readonly hitIdx: number | null } | null => {
      const rect = event.currentTarget?.getBoundingClientRect?.();
      if (rect === undefined || rect.width <= 0 || rect.height <= 0) {
        return null;
      }
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const hitIdx = hitTestChartPoint({
        type,
        series: visibleSeries,
        width: effectiveWidth,
        height,
        pointerX: x,
        pointerY: y,
      });
      return { pos: { x, y }, hitIdx };
    },
    [effectiveWidth, height, type, visibleSeries],
  );

  const handleStagePointerDown = useCallback(
    (event: StagePointerEvent): void => {
      if (type === "sparkline" || !scrubbingEnabled) {
        return;
      }
      const hit = hitTestFromEvent(event);
      if (hit === null) {
        return;
      }
      dragPointerIdRef.current = event.pointerId ?? 0;
      safeSetPointerCapture(event.currentTarget, event.pointerId);
      setPointerPos(hit.pos);
      setHoveredIndex(hit.hitIdx);
      if (hit.hitIdx !== null) {
        setLastHoveredIndex(hit.hitIdx);
        emitThrottledSelectionHaptic(hit.hitIdx);
        if (onBrushChange !== undefined) {
          brushAnchorRef.current = hit.hitIdx;
          brushRangeRef.current = [hit.hitIdx, hit.hitIdx];
          setBrushRange(brushRangeRef.current);
        }
      }
    },
    [emitThrottledSelectionHaptic, hitTestFromEvent, onBrushChange, scrubbingEnabled, type],
  );

  const handleStagePointerMove = useCallback(
    (event: StagePointerEvent): void => {
      if (type === "sparkline") {
        return;
      }
      const hit = hitTestFromEvent(event);
      if (hit === null) {
        return;
      }
      setPointerPos(hit.pos);
      setHoveredIndex(hit.hitIdx);
      if (hit.hitIdx !== null) {
        setLastHoveredIndex(hit.hitIdx);
        if (dragPointerIdRef.current !== null) {
          emitThrottledSelectionHaptic(hit.hitIdx);
          if (brushAnchorRef.current !== null) {
            const start = Math.min(brushAnchorRef.current, hit.hitIdx);
            const end = Math.max(brushAnchorRef.current, hit.hitIdx);
            brushRangeRef.current = [start, end];
            setBrushRange(brushRangeRef.current);
          }
        }
      }
    },
    [emitThrottledSelectionHaptic, hitTestFromEvent, type],
  );

  const handleStagePointerEnd = useCallback(
    (event: StagePointerEvent): void => {
      if (dragPointerIdRef.current === null) {
        return;
      }
      safeReleasePointerCapture(event.currentTarget, event.pointerId);
      dragPointerIdRef.current = null;
      const anchor = brushAnchorRef.current;
      const finalRange = brushRangeRef.current;
      brushAnchorRef.current = null;
      brushRangeRef.current = null;
      if (anchor !== null && finalRange !== null && finalRange[0] !== finalRange[1]) {
        tactile.trigger("snap");
        onBrushChange?.(finalRange);
      }
      setBrushRange(null);
    },
    [onBrushChange, tactile],
  );

  const handleStagePointerLeave = useCallback((): void => {
    if (dragPointerIdRef.current !== null) {
      return;
    }
    setHoveredIndex(null);
    setPointerPos(null);
    lastHapticIndexRef.current = null;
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

  const handleStageKeyDown = useCallback(
    (event: StageKeyEvent): void => {
      if (type === "sparkline" || categories.length === 0) {
        return;
      }
      // The plot is drawn left-to-right in every writing direction, so the arrows are physical.
      const nextKey = "ArrowRight";
      const prevKey = "ArrowLeft";
      const lastIdx = categories.length - 1;
      if (event.key === nextKey) {
        event.preventDefault();
        const current = hoveredIndex ?? -1;
        const next = Math.min(lastIdx, current + 1);
        tactile.trigger(next === current ? "boundary" : "selection");
        activateCategoryByIndex(next);
        return;
      }
      if (event.key === prevKey) {
        event.preventDefault();
        const current = hoveredIndex ?? categories.length;
        const next = Math.max(0, current - 1);
        tactile.trigger(next === current ? "boundary" : "selection");
        activateCategoryByIndex(next);
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        tactile.trigger("selection");
        activateCategoryByIndex(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        tactile.trigger("selection");
        activateCategoryByIndex(lastIdx);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setHoveredIndex(null);
        setPointerPos(null);
        brushAnchorRef.current = null;
        brushRangeRef.current = null;
        setBrushRange(null);
      }
    },
    [activateCategoryByIndex, categories.length, hoveredIndex, tactile, type],
  );

  const isRadial = type === "pie" || type === "donut";
  const isGeometryHitTest = isRadial || type === "scatter";
  // A pie/donut draws one series; its slices are the categories, coloured by position.
  const inspectedSeries = isRadial ? visibleSeries.slice(0, 1) : visibleSeries;

  const describeCategory = useCallback(
    (idx: number): string => {
      const values: string[] = [];
      for (const s of inspectedSeries) {
        const pt = s.data[idx];
        if (pt !== undefined) {
          values.push(`${s.label} ${formatChartValue(pt.value)}`);
        }
      }
      const label = categories[idx] ?? "";
      return values.length > 0 ? `${label}: ${values.join(", ")}` : label;
    },
    [categories, inspectedSeries],
  );

  // Text alternative for the drawing itself: without it a chart that has no data-table toggle
  // (a sparkline) exposes nothing but its type.
  const canvasSummary = useMemo((): string => {
    const parts: string[] = [];
    for (const s of inspectedSeries.slice(0, SUMMARY_SERIES_LIMIT)) {
      const finite = s.data.map((pt) => pt.value).filter((value) => Number.isFinite(value));
      const first = finite[0];
      const last = finite.at(-1);
      if (first === undefined || last === undefined) {
        parts.push(`${s.label}: no data`);
      } else {
        parts.push(
          `${s.label}: ${String(finite.length)} points, from ${String(first)} to ${String(last)}, lowest ${String(Math.min(...finite))}, highest ${String(Math.max(...finite))}`,
        );
      }
    }
    if (inspectedSeries.length > SUMMARY_SERIES_LIMIT) {
      parts.push(`and ${String(inspectedSeries.length - SUMMARY_SERIES_LIMIT)} more series`);
    }
    const heading = `${type} chart`;
    return parts.length > 0 ? `${heading}. ${parts.join(". ")}` : `${heading}, no data`;
  }, [inspectedSeries, type]);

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

  const yTicks = useMemo((): ReadonlyArray<{ readonly value: number; readonly y: number }> => {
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
    return [...scale.ticks]
      .toReversed()
      .map((tick) => ({ value: tick, y: Math.round(scale.mapValue(tick)) }));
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
      ariaLabel={type !== "sparkline" ? "Chart data points" : undefined}
      onKeyDown={handleStageKeyDown}
      onLostPointerCapture={handleStagePointerEnd}
      onPointerCancel={handleStagePointerEnd}
      onPointerDown={handleStagePointerDown}
      onPointerLeave={handleStagePointerLeave}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerEnd}
      style={{
        position: "relative",
        width: effectiveWidth,
        height,
        // Scrubbing is horizontal; keep vertical page scrolling available to touch users.
        touchAction: type !== "sparkline" && scrubbingEnabled ? "pan-y" : undefined,
      }}
      role={type !== "sparkline" ? "group" : undefined}
      tabIndex={type !== "sparkline" ? 0 : undefined}
      testId={testId !== undefined ? `${testId}-stage` : undefined}
    >
      <VectorCanvas
        ariaLabel={ariaLabel ?? canvasSummary}
        height={height}
        paths={paths}
        role="img"
        testId={testId !== undefined ? `${testId}-canvas` : undefined}
        width={effectiveWidth}
      />

      {brushRange !== null && categories.length > 0 ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${String((brushRange[0] / categories.length) * 100)}%`,
            width: `${String(((brushRange[1] - brushRange[0] + 1) / categories.length) * 100)}%`,
            backgroundColor: schemeTokens.ramps.brand.step4,
            opacity: 0.45,
            borderInlineStartWidth: 1,
            borderInlineEndWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.ramps.brand.step9,
            pointerEvents: "none",
          }}
          testId={testId !== undefined ? `${testId}-brush` : undefined}
        />
      ) : null}

      {type !== "sparkline" && categories.length > 0 ? (
        <Box
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            // The SVG is not mirrored in RTL, so keep the hit targets in the plot's order.
            flexDirection: isRtl ? "row-reverse" : "row",
          }}
        >
          {categories.map((cat, idx) => (
            <PressablePrimitive
              ariaLabel={describeCategory(idx)}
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
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {displayTooltipLabel}
          </TextPrimitive>
          {inspectedSeries.map((s, sIdx) => {
            const pt = s.data[displayTooltipIndex];
            if (pt === undefined) {
              return null;
            }
            const seriesColor = isRadial
              ? (palette[displayTooltipIndex % palette.length] ?? schemeTokens.ramps.brand.step9)
              : (s.color ?? palette[sIdx % palette.length] ?? schemeTokens.ramps.brand.step9);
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
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.foregroundMuted,
                  }}
                >
                  {`${s.label}: ${formatChartValue(pt.value)}`}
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
      // One landmark per inline sparkline would flood landmark navigation.
      role={type === "sparkline" ? "group" : "region"}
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
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
        <SurfaceFrame
          ariaLabel={title !== undefined ? `${title} data table` : "Chart data table"}
          radius={tokens.radii.md}
          role="table"
          style={{
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            animation: reducedMotion
              ? undefined
              : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
          }}
          testID={testId !== undefined ? `${testId}-data-table` : undefined}
          tier="raised"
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
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                borderWidth: 0,
                borderTopWidth: 1,
                borderStyle: "solid",
                borderTopColor: schemeTokens.borderSubtle,
              }}
            >
              <Box role="cell" style={{ flex: 1 }}>
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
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
                        fontVariantNumeric: "tabular-nums",
                        color: schemeTokens.foreground,
                      }}
                    >
                      {pt !== undefined ? formatChartValue(pt.value) : "—"}
                    </TextPrimitive>
                  </Box>
                );
              })}
            </Box>
          ))}
        </SurfaceFrame>
      ) : (
        <Box style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Box style={{ display: "flex", flexDirection: "row", alignItems: "stretch", gap: 6 }}>
            {isCartesian && yTicks.length > 0 ? (
              <Box
                ariaHidden
                style={{
                  position: "relative",
                  height,
                  minWidth: 32,
                  textAlign: "end",
                  flexShrink: 0,
                }}
                testId={testId !== undefined ? `${testId}-y-axis` : undefined}
              >
                {yTicks.map((tick) => (
                  <TextPrimitive
                    as="span"
                    key={String(tick.value)}
                    style={{
                      position: "absolute",
                      insetInlineEnd: 0,
                      top: tick.y,
                      transform: "translateY(-50%)",
                      fontFamily: config.typography.fontFamily.mono.join(", "),
                      fontSize: 10,
                      fontVariantNumeric: "tabular-nums",
                      color: schemeTokens.foregroundMuted,
                      lineHeight: 1,
                    }}
                  >
                    {String(Math.round(tick.value * 100) / 100)}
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
                // Same order as the (unmirrored) plot above it.
                flexDirection: isRtl ? "row-reverse" : "row",
                justifyContent: type === "bar" ? "space-around" : "space-between",
                width: effectiveWidth,
                marginInlineStart: yTicks.length > 0 ? 38 : 0,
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
                    flex: type === "bar" ? 1 : undefined,
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: 10,
                    fontVariantNumeric: config.typography.tabularNumerals
                      ? "tabular-nums"
                      : undefined,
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
          {isRadial
            ? categories.map((cat, idx) => (
                // Slices are coloured by position, so the key lists categories, not series.
                <Box
                  key={`${cat}-${String(idx)}`}
                  style={{
                    display: "inline-flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingInline: 8,
                    paddingBlock: 4,
                    opacity: hoveredIndex !== null && hoveredIndex !== idx ? 0.45 : 1,
                    transition: reducedMotion
                      ? undefined
                      : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                  }}
                  testId={
                    testId !== undefined ? `${testId}-legend-slice-${String(idx)}` : undefined
                  }
                >
                  <Box
                    ariaHidden
                    as="span"
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: tokens.radii.full,
                      backgroundColor:
                        palette[idx % palette.length] ?? schemeTokens.ramps.brand.step9,
                    }}
                  />
                  <TextPrimitive
                    as="span"
                    style={{
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.xs.fontSize,
                      color: schemeTokens.foreground,
                    }}
                  >
                    {cat}
                  </TextPrimitive>
                </Box>
              ))
            : null}
          {(isRadial ? [] : series).map((s, idx) => {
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
                  ariaHidden
                  as="span"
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
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    color: schemeTokens.foreground,
                    // Hidden is not signalled by dimming alone.
                    textDecoration: isHidden ? "line-through" : undefined,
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
