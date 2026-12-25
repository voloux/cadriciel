import { useCallback, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { usePresence, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  MeasuredView,
  PressablePrimitive,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  DomInteractionController,
  MicroTextStyleResolver,
  MinimumWidth,
} from "../../../shared/index.js";
import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";
import { ChartSuiteController } from "../controllers/chart_suite_controller.js";
import { ChartSuiteStyleResolver } from "../styles/chart_suite_style_resolver.js";
import { buildChartPaths } from "../utils/build_chart_paths.js";
import { ChartAxisLayout } from "../utils/chart_axis_layout.js";
import { describeChart } from "../utils/describe_chart.js";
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
    formatValue,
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
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const tactile = useTactileFeedback();
  const { locale } = useVolouxMessages();
  const formatPoint = (value: number): string =>
    formatValue !== undefined && Number.isFinite(value)
      ? formatValue(value)
      : formatChartValue(value, locale);
  const scrubbingEnabled = config.interaction.scrubbing.enabled;

  const [state, controller] = useMvcController<ChartSuiteState, ChartSuiteController>(
    () =>
      new ChartSuiteController({
        type,
        series,
        explicitWidth,
        height,
        reducedMotion,
        scrubbingEnabled,
      }),
    (activeController) => {
      activeController.syncOptions({
        type,
        series,
        explicitWidth,
        height,
        reducedMotion,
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

  const handleTooltipMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleTooltipMeasure(rect);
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

  const labelHeight = MicroTextStyleResolver.resolveLineHeight(tokens);
  const yTicks = ChartAxisLayout.pickTicks(state.yTicks, labelHeight);
  const xLabels = useMemo(
    () =>
      ChartAxisLayout.resolveLabels({
        labels: state.isCartesian ? state.categories : [],
        marks: state.isCartesian ? state.marks : [],
        width: state.effectiveWidth,
        fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
        isUneven: state.type === "scatter",
      }),
    [state.categories, state.effectiveWidth, state.isCartesian, state.marks, state.type, tokens],
  );

  const moveFocus = (index: number): void => {
    // Moving on to another category is not leaving the chart.
    movingFocusRef.current = true;
    DomInteractionController.focusDomElement(sliceRefs.current[index]);
    movingFocusRef.current = false;
  };

  const stageContent = (
    <Box
      ariaLabel={state.type !== "sparkline" ? "Chart data points" : undefined}
      onClick={
        state.type !== "sparkline"
          ? (): void => {
              controller.handleStageClick();
            }
          : undefined
      }
      onKeyDown={(event) => {
        const next = controller.handleStageKeyDown(event, (haptic) => {
          tactile.trigger(haptic);
        });
        if (next !== null) {
          moveFocus(next);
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
      onMouseDown={(event) => {
        // A mark is rarely where its part of the stage is. The focus follows the mark.
        const pressed = controller.getPressedIndex();
        if (pressed !== null) {
          event.preventDefault();
          moveFocus(pressed);
        }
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
        ariaLabel={ariaLabel ?? describeChart(state.type, state.inspectedSeries, formatPoint)}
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
          {state.marks.map((mark, idx) => (
            <PressablePrimitive
              ariaLabel={controller.describeCategory(idx, formatPoint)}
              // Slices have any color, so their ring brings its own light line.
              focusRing={state.isRadial ? "inside" : "outside"}
              key={`${state.categories[idx] ?? ""}-${String(idx)}`}
              onBlur={() => {
                if (!movingFocusRef.current) {
                  controller.handleStagePointerLeave();
                }
              }}
              onFocus={() => {
                if (!movingFocusRef.current) {
                  controller.activateCategoryByIndex(idx);
                }
              }}
              onHoverIn={
                state.isGeometryHitTest
                  ? undefined
                  : (): void => {
                      controller.activateCategoryByIndex(idx);
                    }
              }
              onPress={() => {
                controller.handleCategoryPress(idx);
              }}
              ref={(element) => {
                sliceRefs.current[idx] = element;
              }}
              style={ChartSuiteStyleResolver.resolveSliceButtonStyle(
                mark,
                state.isGeometryHitTest,
                tokens.radii.full,
              )}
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
        <MeasuredView onMeasure={handleTooltipMeasure} style={styles.tooltipPlaceStyle}>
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
                    style={ChartSuiteStyleResolver.resolveSwatchStyle(
                      seriesColor,
                      tokens.radii.full,
                    )}
                  />
                  <TextPrimitive as="span" style={styles.tooltipTextStyle}>
                    {`${s.label}: ${formatPoint(pt.value)}`}
                  </TextPrimitive>
                </Box>
              );
            })}
          </SurfaceFrame>
        </MeasuredView>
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
                      {pt !== undefined ? formatPoint(pt.value) : "\u2014"}
                    </TextPrimitive>
                  </Box>
                );
              })}
            </Box>
          ))}
        </SurfaceFrame>
      ) : (
        <Box style={styles.chartBodyRowStyle}>
          {yTicks.length > 0 ? (
            <Box
              ariaHidden
              style={styles.yAxisStyle}
              testId={testId !== undefined ? `${testId}-y-axis` : undefined}
            >
              {yTicks.map((tick, idx) => (
                <TextPrimitive
                  as="span"
                  key={String(tick.value)}
                  style={ChartSuiteStyleResolver.resolveYTickStyle(
                    styles,
                    labelHeight,
                    tick.y,
                    yTicks[idx - 1]?.y,
                  )}
                >
                  {formatPoint(tick.value)}
                </TextPrimitive>
              ))}
            </Box>
          ) : null}

          <Box style={styles.plotColumnStyle}>
            {explicitWidth === undefined || state.type !== "sparkline" ? (
              <MeasuredView onMeasure={handleStageMeasure} style={styles.measuredStageWrapStyle}>
                {stageContent}
                <MinimumWidth width={explicitWidth ?? chartSuiteDefaults.stageWidth} />
              </MeasuredView>
            ) : (
              stageContent
            )}

            {xLabels.length > 0 ? (
              <Box
                ariaHidden
                dir="ltr"
                style={styles.xAxisStyle}
                testId={testId !== undefined ? `${testId}-x-axis` : undefined}
              >
                {xLabels.map((label) => (
                  <TextPrimitive
                    as="span"
                    dir="auto"
                    key={label.index}
                    numberOfLines={label.lines}
                    style={ChartSuiteStyleResolver.resolveXTickStyle(styles, label)}
                  >
                    {label.text}
                  </TextPrimitive>
                ))}
              </Box>
            ) : null}
          </Box>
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
                  style={ChartSuiteStyleResolver.resolveRadialLegendItemStyle(state, idx, tokens)}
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
