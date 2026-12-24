import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { DomInteractionController } from "../../../shared/index.js";
import { ChartSuiteController } from "../controllers/chart_suite_controller.js";
import { ChartSuiteStyleResolver } from "../styles/chart_suite_style_resolver.js";
import { buildChartPaths } from "../utils/build_chart_paths.js";
import { formatChartValue } from "../utils/format_chart_value.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { ChartSuiteProps } from "../types/chart_suite_props.js";
import type { ChartSuiteState } from "../types/chart_suite_state.js";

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
  const isRtl = useVolouxContext().direction === "rtl";
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const scrubbingEnabled = config.interaction.scrubbing.enabled;

  const [state, controller] = useMvcController<ChartSuiteState, ChartSuiteController>(
    () =>
      new ChartSuiteController({
        type,
        series,
        explicitWidth,
        height,
        reducedMotion,
        isRtl,
        scrubbingEnabled,
      }),
    (activeController) => {
      activeController.syncOptions({
        type,
        series,
        explicitWidth,
        height,
        reducedMotion,
        isRtl,
        scrubbingEnabled,
      });
    },
  );

  const handleStageMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleStageMeasure(rect);
    },
    [controller],
  );

  const hoveredLabel =
    state.hoveredIndex !== null ? state.categories[state.hoveredIndex] : undefined;
  const isTooltipActive =
    state.hoveredIndex !== null && hoveredLabel !== undefined && state.visibleSeries.length > 0;
  const tooltipPresence = usePresence(isTooltipActive, {
    exitDurationMs: 140,
    reducedMotion: state.reducedMotion,
  });
  const displayTooltipIndex = state.hoveredIndex ?? state.lastHoveredIndex;
  const displayTooltipLabel =
    displayTooltipIndex !== null ? state.categories[displayTooltipIndex] : undefined;
  const isTooltipVisible = tooltipPresence.phase === "entered";

  // The categories are one Tab stop. Arrow keys move focus from one to the next.
  const sliceRefs = useRef<unknown[]>([]);
  const movingFocusRef = useRef(false);
  const activeSliceIndex = Math.min(
    state.hoveredIndex ?? state.lastHoveredIndex ?? 0,
    state.categories.length - 1,
  );

  const styles = useMemo(
    () =>
      ChartSuiteStyleResolver.resolve({
        tokens,
        config,
        scheme,
        state,
        explicitWidth,
        isTooltipVisible,
        style,
      }),
    [tokens, config, scheme, state, explicitWidth, isTooltipVisible, style],
  );

  const paths = useMemo(
    () =>
      buildChartPaths({
        type: state.type,
        series: state.visibleSeries,
        palette: styles.palette,
        width: state.effectiveWidth,
        height: state.height,
        gridColor: styles.gridColor,
        crosshairColor: styles.crosshairColor,
        sliceSeparatorColor: styles.sliceSeparatorColor,
        activeIndex: state.hoveredIndex,
        mounted: state.mounted,
        reducedMotion: state.reducedMotion,
      }),
    [
      state.type,
      state.visibleSeries,
      styles.palette,
      state.effectiveWidth,
      state.height,
      styles.gridColor,
      styles.crosshairColor,
      styles.sliceSeparatorColor,
      state.hoveredIndex,
      state.mounted,
      state.reducedMotion,
    ],
  );

  const stageContent = (
    <Box
      ariaLabel={state.type !== "sparkline" ? "Chart data points" : undefined}
      onKeyDown={(event) => {
        const next = controller.handleStageKeyDown(event, (haptic) => {
          tactile.trigger(haptic);
        });
        if (next !== null) {
          // Moving on to the next category is not leaving the chart.
          movingFocusRef.current = true;
          DomInteractionController.focusDomElement(sliceRefs.current[next]);
          movingFocusRef.current = false;
        }
      }}
      onLostPointerCapture={(event) => {
        controller.handleStagePointerEnd(event, {
          onBrushChange,
          onHaptic: (haptic) => {
            tactile.trigger(haptic);
          },
        });
      }}
      onPointerCancel={(event) => {
        controller.handleStagePointerEnd(event, {
          onBrushChange,
          onHaptic: (haptic) => {
            tactile.trigger(haptic);
          },
        });
      }}
      onPointerDown={(event) => {
        controller.handleStagePointerDown(event, {
          onBrushChange,
          onHaptic: (haptic) => {
            tactile.trigger(haptic);
          },
        });
      }}
      onPointerLeave={() => {
        controller.handleStagePointerLeave();
      }}
      onPointerMove={(event) => {
        controller.handleStagePointerMove(event, (haptic) => {
          tactile.trigger(haptic);
        });
      }}
      onPointerUp={(event) => {
        controller.handleStagePointerEnd(event, {
          onBrushChange,
          onHaptic: (haptic) => {
            tactile.trigger(haptic);
          },
        });
      }}
      role={state.type !== "sparkline" ? "group" : undefined}
      style={styles.stageStyle}
      testId={testId !== undefined ? `${testId}-stage` : undefined}
    >
      <VectorCanvas
        ariaLabel={ariaLabel ?? state.canvasSummary}
        height={state.height}
        paths={paths}
        role="img"
        testId={testId !== undefined ? `${testId}-canvas` : undefined}
        width={state.effectiveWidth}
      />

      {styles.brushStyle !== undefined ? (
        <Box
          ariaHidden
          style={styles.brushStyle}
          testId={testId !== undefined ? `${testId}-brush` : undefined}
        />
      ) : null}

      {state.type !== "sparkline" && state.categories.length > 0 ? (
        <Box style={styles.sliceOverlayStyle}>
          {state.categories.map((cat, idx) => (
            <PressablePrimitive
              ariaLabel={controller.describeCategory(idx)}
              key={`${cat}-${String(idx)}`}
              onBlur={() => {
                if (!movingFocusRef.current) {
                  controller.handleStagePointerLeave();
                }
              }}
              onFocus={() => {
                controller.activateCategoryByIndex(idx);
              }}
              onHoverIn={
                state.isGeometryHitTest
                  ? undefined
                  : (): void => {
                      controller.activateCategoryByIndex(idx);
                    }
              }
              onPress={() => {
                controller.activateCategoryByIndex(idx);
              }}
              ref={(element) => {
                sliceRefs.current[idx] = element;
              }}
              style={styles.sliceButtonStyle}
              tabIndex={idx === activeSliceIndex ? 0 : -1}
              testId={testId !== undefined ? `${testId}-slice-${String(idx)}` : undefined}
              type="button"
            />
          ))}
        </Box>
      ) : null}

      {tooltipPresence.isMounted &&
      displayTooltipIndex !== null &&
      displayTooltipLabel !== undefined &&
      state.visibleSeries.length > 0 ? (
        <SurfaceFrame
          radius={tokens.radii.sm}
          role="tooltip"
          style={styles.tooltipStyle}
          testID={testId !== undefined ? `${testId}-tooltip` : undefined}
          tier="floating"
        >
          <TextPrimitive as="span" style={styles.tooltipTitleStyle}>
            {displayTooltipLabel}
          </TextPrimitive>
          {state.inspectedSeries.map((s, sIdx) => {
            const pt = s.data[displayTooltipIndex];
            if (pt === undefined) {
              return null;
            }
            const seriesColor = state.isRadial
              ? (styles.palette[displayTooltipIndex % styles.palette.length] ?? styles.brandColor)
              : (s.color ?? styles.palette[sIdx % styles.palette.length] ?? styles.brandColor);
            return (
              <Box key={s.id} style={styles.tooltipRowStyle}>
                <Box
                  ariaHidden
                  style={ChartSuiteStyleResolver.resolveSwatchStyle(seriesColor, tokens.radii.full)}
                />
                <TextPrimitive as="span" style={styles.tooltipTextStyle}>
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
      ariaLabel={
        ariaLabel ??
        (title !== undefined ? `${title} (${state.type} chart)` : `${state.type} chart`)
      }
      id={id}
      ref={ref}
      role={state.type === "sparkline" ? "group" : "region"}
      style={styles.rootStyle}
      testId={testId}
    >
      {title !== undefined || showDataTableToggle ? (
        <Box style={styles.headerStyle}>
          {title !== undefined ? (
            <TextPrimitive
              as="span"
              style={styles.titleStyle}
              testId={testId !== undefined ? `${testId}-title` : undefined}
            >
              {title}
            </TextPrimitive>
          ) : (
            <Box />
          )}

          {showDataTableToggle ? (
            <PressablePrimitive
              ariaLabel={state.showTable ? "Show chart view" : "Show accessible data table"}
              ariaPressed={state.showTable}
              onPress={() => {
                controller.toggleTable();
              }}
              style={styles.tableToggleStyle}
              testId={testId !== undefined ? `${testId}-table-toggle` : undefined}
              type="button"
            >
              <TextPrimitive as="span" style={styles.tableToggleTextStyle}>
                {state.showTable ? "Chart view" : "Data table"}
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>
      ) : null}

      {state.showTable ? (
        <SurfaceFrame
          ariaLabel={title !== undefined ? `${title} data table` : "Chart data table"}
          radius={tokens.radii.md}
          role="table"
          style={styles.tableFrameStyle}
          testID={testId !== undefined ? `${testId}-data-table` : undefined}
          tier="raised"
        >
          <Box role="row" style={styles.tableHeaderRowStyle}>
            <Box role="columnheader" style={{ flex: 1 }}>
              <TextPrimitive as="span" style={styles.tableHeaderTextStyle}>
                Category
              </TextPrimitive>
            </Box>
            {state.visibleSeries.map((s) => (
              <Box key={s.id} role="columnheader" style={{ flex: 1 }}>
                <TextPrimitive as="span" style={styles.tableHeaderTextStyle}>
                  {s.label}
                </TextPrimitive>
              </Box>
            ))}
          </Box>

          {state.categories.map((cat, idx) => (
            <Box key={`${cat}-${String(idx)}`} role="row" style={styles.tableDataRowStyle}>
              <Box role="cell" style={{ flex: 1 }}>
                <TextPrimitive as="span" style={styles.tableCategoryTextStyle}>
                  {cat}
                </TextPrimitive>
              </Box>
              {state.visibleSeries.map((s) => {
                const pt = s.data[idx];
                return (
                  <Box key={s.id} role="cell" style={{ flex: 1 }}>
                    <TextPrimitive as="span" style={styles.tableValueTextStyle}>
                      {pt !== undefined ? formatChartValue(pt.value) : "\u2014"}
                    </TextPrimitive>
                  </Box>
                );
              })}
            </Box>
          ))}
        </SurfaceFrame>
      ) : (
        <Box style={styles.chartBodyColumnStyle}>
          <Box style={styles.chartBodyRowStyle}>
            {state.isCartesian && state.yTicks.length > 0 ? (
              <Box
                ariaHidden
                style={styles.yAxisStyle}
                testId={testId !== undefined ? `${testId}-y-axis` : undefined}
              >
                {state.yTicks.map((tick) => (
                  <TextPrimitive
                    as="span"
                    key={String(tick.value)}
                    style={{ ...styles.yTickBaseStyle, top: tick.y }}
                  >
                    {String(Math.round(tick.value * 100) / 100)}
                  </TextPrimitive>
                ))}
              </Box>
            ) : null}

            {explicitWidth === undefined ? (
              <MeasuredView onMeasure={handleStageMeasure} style={styles.measuredStageWrapStyle}>
                {stageContent}
              </MeasuredView>
            ) : (
              stageContent
            )}
          </Box>

          {state.isCartesian && state.categories.length > 0 ? (
            <Box
              ariaHidden
              style={styles.xAxisStyle}
              testId={testId !== undefined ? `${testId}-x-axis` : undefined}
            >
              {state.categories.map((cat, idx) => (
                <TextPrimitive as="span" key={`${cat}-${String(idx)}`} style={styles.xTickStyle}>
                  {cat}
                </TextPrimitive>
              ))}
            </Box>
          ) : null}
        </Box>
      )}

      {showLegend && series.length > 0 ? (
        <Box
          style={styles.legendContainerStyle}
          testId={testId !== undefined ? `${testId}-legend` : undefined}
        >
          {state.isRadial
            ? state.categories.map((cat, idx) => (
                <Box
                  key={`${cat}-${String(idx)}`}
                  style={ChartSuiteStyleResolver.resolveRadialLegendItemStyle(state, idx)}
                  testId={
                    testId !== undefined ? `${testId}-legend-slice-${String(idx)}` : undefined
                  }
                >
                  <Box
                    ariaHidden
                    as="span"
                    style={ChartSuiteStyleResolver.resolveSwatchStyle(
                      styles.palette[idx % styles.palette.length] ?? styles.brandColor,
                      tokens.radii.full,
                    )}
                  />
                  <TextPrimitive as="span" style={styles.legendTextStyle}>
                    {cat}
                  </TextPrimitive>
                </Box>
              ))
            : null}
          {(state.isRadial ? [] : series).map((s, idx) => {
            const isHidden = state.hiddenIds.includes(s.id);
            const isDimmedByHover =
              state.hoveredSeriesId !== null && state.hoveredSeriesId !== s.id && !isHidden;
            const swatchColor =
              s.color ?? styles.palette[idx % styles.palette.length] ?? styles.brandColor;
            return (
              <PressablePrimitive
                ariaLabel={`Toggle series ${s.label}`}
                ariaPressed={!isHidden}
                expandHitTarget
                key={s.id}
                onHoverIn={() => {
                  if (!isHidden) {
                    controller.setHoveredSeriesId(s.id);
                  }
                }}
                onHoverOut={() => {
                  controller.clearHoveredSeriesIdIf(s.id);
                }}
                onPress={() => {
                  controller.toggleSeries(s.id);
                }}
                style={ChartSuiteStyleResolver.resolveSeriesLegendButtonStyle({
                  tokens,
                  scheme,
                  reducedMotion: state.reducedMotion,
                  isHidden,
                  isDimmed: isDimmedByHover,
                })}
                testId={testId !== undefined ? `${testId}-legend-${s.id}` : undefined}
                type="button"
              >
                <Box
                  ariaHidden
                  as="span"
                  style={ChartSuiteStyleResolver.resolveSwatchStyle(swatchColor, tokens.radii.full)}
                />
                <TextPrimitive
                  as="span"
                  style={{
                    ...styles.legendTextStyle,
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
