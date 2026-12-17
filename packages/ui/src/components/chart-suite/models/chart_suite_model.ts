import { BaseModel, ChartScaleEngine } from "@voloux/ui/core";

import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";

import type { ChartSeries } from "../types/chart_series.js";
import type { ChartStagePointerPos } from "../types/chart_stage_pointer_pos.js";
import type { ChartSuiteOptions } from "../types/chart_suite_options.js";
import type { ChartSuiteState } from "../types/chart_suite_state.js";
import type { ChartTickEntry } from "../types/chart_tick_entry.js";
import type { ChartType } from "../types/chart_type.js";

export class ChartSuiteModel extends BaseModel<ChartSuiteState> {
  #explicitWidth: number | undefined;

  constructor(options?: ChartSuiteOptions) {
    const resolved: ChartSuiteOptions = options ?? {
      type: "line",
      series: [],
      height: 200,
      reducedMotion: false,
      isRtl: false,
      scrubbingEnabled: true,
    };
    super(
      ChartSuiteModel.#deriveState({
        type: resolved.type,
        series: resolved.series,
        hiddenIds: [],
        hoveredSeriesId: null,
        hoveredIndex: null,
        lastHoveredIndex: null,
        pointerPos: null,
        measuredWidth: chartSuiteDefaults.stageWidth,
        explicitWidth: resolved.explicitWidth,
        height: resolved.height,
        showTable: false,
        mounted: resolved.reducedMotion,
        brushRange: null,
        reducedMotion: resolved.reducedMotion,
        isRtl: resolved.isRtl,
        scrubbingEnabled: resolved.scrubbingEnabled,
      }),
    );
    this.#explicitWidth = resolved.explicitWidth;
  }

  static #computeYTicks(
    type: ChartType,
    isCartesian: boolean,
    visibleSeries: readonly ChartSeries[],
    height: number,
  ): readonly ChartTickEntry[] {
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
    const scale = ChartScaleEngine.computeChartScales({
      values,
      range: [height - 16, 16],
      includeZero: type === "bar" || type === "area",
    });
    return [...scale.ticks]
      .toReversed()
      .map((tick) => ({ value: tick, y: Math.round(scale.mapValue(tick)) }));
  }

  static #buildCanvasSummary(type: ChartType, inspectedSeries: readonly ChartSeries[]): string {
    const parts: string[] = [];
    for (const s of inspectedSeries.slice(0, chartSuiteDefaults.summarySeriesLimit)) {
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
    if (inspectedSeries.length > chartSuiteDefaults.summarySeriesLimit) {
      parts.push(
        `and ${String(inspectedSeries.length - chartSuiteDefaults.summarySeriesLimit)} more series`,
      );
    }
    const heading = `${type} chart`;
    return parts.length > 0 ? `${heading}. ${parts.join(". ")}` : `${heading}, no data`;
  }

  static #deriveState(input: {
    readonly type: ChartType;
    readonly series: readonly ChartSeries[];
    readonly hiddenIds: readonly string[];
    readonly hoveredSeriesId: string | null;
    readonly hoveredIndex: number | null;
    readonly lastHoveredIndex: number | null;
    readonly pointerPos: ChartStagePointerPos | null;
    readonly measuredWidth: number;
    readonly explicitWidth?: number | undefined;
    readonly height: number;
    readonly showTable: boolean;
    readonly mounted: boolean;
    readonly brushRange: readonly [number, number] | null;
    readonly reducedMotion: boolean;
    readonly isRtl: boolean;
    readonly scrubbingEnabled: boolean;
  }): ChartSuiteState {
    const effectiveWidth =
      input.explicitWidth ??
      (input.measuredWidth > 0 ? input.measuredWidth : chartSuiteDefaults.stageWidth);
    const visibleSeries = input.series.filter((s) => !input.hiddenIds.includes(s.id));
    const isRadial = input.type === "pie" || input.type === "donut";
    const isCartesian =
      input.type === "bar" ||
      input.type === "line" ||
      input.type === "area" ||
      input.type === "scatter";
    const isGeometryHitTest = isRadial || input.type === "scatter";
    const inspectedSeries = isRadial ? visibleSeries.slice(0, 1) : visibleSeries;
    const first = visibleSeries[0] ?? input.series[0];
    const categories = first !== undefined ? first.data.map((pt) => pt.label) : [];
    const yTicks = ChartSuiteModel.#computeYTicks(
      input.type,
      isCartesian,
      visibleSeries,
      input.height,
    );
    const canvasSummary = ChartSuiteModel.#buildCanvasSummary(input.type, inspectedSeries);

    const tooltipH = 28 + visibleSeries.length * 20;
    let anchorX = effectiveWidth / 2;
    if (input.pointerPos !== null) {
      anchorX = input.pointerPos.x;
    } else if (input.hoveredIndex !== null) {
      anchorX =
        24 +
        ((input.hoveredIndex + 0.5) / Math.max(1, categories.length)) *
          Math.max(10, effectiveWidth - 48);
    }
    const anchorY = input.pointerPos !== null ? input.pointerPos.y : input.height * 0.25;

    let tooltipLeft = anchorX + chartSuiteDefaults.tooltipOffset;
    if (
      tooltipLeft + chartSuiteDefaults.estimatedTooltipWidth >
      effectiveWidth - chartSuiteDefaults.tooltipEdgePadding
    ) {
      tooltipLeft =
        anchorX - chartSuiteDefaults.estimatedTooltipWidth - chartSuiteDefaults.tooltipOffset;
    }
    const maxLeft = Math.max(
      chartSuiteDefaults.tooltipEdgePadding,
      effectiveWidth -
        chartSuiteDefaults.estimatedTooltipWidth -
        chartSuiteDefaults.tooltipEdgePadding,
    );
    tooltipLeft = Math.max(
      chartSuiteDefaults.tooltipEdgePadding,
      Math.min(maxLeft, Math.round(tooltipLeft)),
    );

    let tooltipTop = anchorY + chartSuiteDefaults.tooltipOffset;
    if (tooltipTop + tooltipH > input.height - chartSuiteDefaults.tooltipEdgePadding) {
      tooltipTop = anchorY - tooltipH - chartSuiteDefaults.tooltipOffset;
    }
    const maxTop = Math.max(
      chartSuiteDefaults.tooltipEdgePadding,
      input.height - tooltipH - chartSuiteDefaults.tooltipEdgePadding,
    );
    tooltipTop = Math.max(
      chartSuiteDefaults.tooltipEdgePadding,
      Math.min(maxTop, Math.round(tooltipTop)),
    );

    return {
      type: input.type,
      series: input.series,
      visibleSeries,
      inspectedSeries,
      categories,
      hiddenIds: input.hiddenIds,
      hoveredSeriesId: input.hoveredSeriesId,
      hoveredIndex: input.hoveredIndex,
      lastHoveredIndex: input.lastHoveredIndex,
      pointerPos: input.pointerPos,
      measuredWidth: input.measuredWidth,
      effectiveWidth,
      height: input.height,
      showTable: input.showTable,
      mounted: input.mounted,
      brushRange: input.brushRange,
      isRadial,
      isCartesian,
      isGeometryHitTest,
      yTicks,
      canvasSummary,
      tooltipLeft,
      tooltipTop,
      reducedMotion: input.reducedMotion,
      isRtl: input.isRtl,
      scrubbingEnabled: input.scrubbingEnabled,
    };
  }

  syncOptions(options: ChartSuiteOptions): void {
    const prev = this.getState();
    const prevExplicitWidth = this.#explicitWidth;
    this.#explicitWidth = options.explicitWidth;

    if (
      prev.type === options.type &&
      prev.series === options.series &&
      prevExplicitWidth === options.explicitWidth &&
      prev.height === options.height &&
      prev.reducedMotion === options.reducedMotion &&
      prev.isRtl === options.isRtl &&
      prev.scrubbingEnabled === options.scrubbingEnabled
    ) {
      return;
    }

    this.syncStateSilent((current) =>
      ChartSuiteModel.#deriveState({
        type: options.type,
        series: options.series,
        hiddenIds: current.hiddenIds,
        hoveredSeriesId: current.hoveredSeriesId,
        hoveredIndex: current.hoveredIndex,
        lastHoveredIndex: current.lastHoveredIndex,
        pointerPos: current.pointerPos,
        measuredWidth: current.measuredWidth,
        explicitWidth: options.explicitWidth,
        height: options.height,
        showTable: current.showTable,
        mounted: current.mounted || options.reducedMotion,
        brushRange: current.brushRange,
        reducedMotion: options.reducedMotion,
        isRtl: options.isRtl,
        scrubbingEnabled: options.scrubbingEnabled,
      }),
    );
  }

  toggleSeries(seriesId: string): void {
    const prev = this.getState();
    const hiddenIds = prev.hiddenIds.includes(seriesId)
      ? prev.hiddenIds.filter((item) => item !== seriesId)
      : [...prev.hiddenIds, seriesId];
    this.#commit({ hiddenIds });
  }

  toggleTable(): void {
    this.#commit({ showTable: !this.getState().showTable });
  }

  setMounted(mounted: boolean): void {
    if (this.getState().mounted === mounted) {
      return;
    }
    this.#commit({ mounted });
  }

  setMeasuredWidth(width: number): void {
    const rounded = Math.round(width);
    if (rounded <= 0 || this.getState().measuredWidth === rounded) {
      return;
    }
    this.#commit({ measuredWidth: rounded });
  }

  setHoveredSeriesId(hoveredSeriesId: string | null): void {
    if (this.getState().hoveredSeriesId === hoveredSeriesId) {
      return;
    }
    this.#commit({ hoveredSeriesId });
  }

  clearHoveredSeriesIdIf(seriesId: string): void {
    if (this.getState().hoveredSeriesId !== seriesId) {
      return;
    }
    this.#commit({ hoveredSeriesId: null });
  }

  setInteractionState(patch: {
    readonly hoveredIndex?: number | null | undefined;
    readonly lastHoveredIndex?: number | null | undefined;
    readonly pointerPos?: ChartStagePointerPos | null | undefined;
    readonly brushRange?: readonly [number, number] | null | undefined;
  }): void {
    this.#commit(patch);
  }

  #commit(patch: { readonly [K in keyof ChartSuiteState]?: ChartSuiteState[K] | undefined }): void {
    this.updateState((prev) =>
      ChartSuiteModel.#deriveState({
        type: patch.type ?? prev.type,
        series: patch.series ?? prev.series,
        hiddenIds: patch.hiddenIds ?? prev.hiddenIds,
        hoveredSeriesId:
          patch.hoveredSeriesId !== undefined ? patch.hoveredSeriesId : prev.hoveredSeriesId,
        hoveredIndex: patch.hoveredIndex !== undefined ? patch.hoveredIndex : prev.hoveredIndex,
        lastHoveredIndex:
          patch.lastHoveredIndex !== undefined ? patch.lastHoveredIndex : prev.lastHoveredIndex,
        pointerPos: patch.pointerPos !== undefined ? patch.pointerPos : prev.pointerPos,
        measuredWidth: patch.measuredWidth ?? prev.measuredWidth,
        explicitWidth: this.#explicitWidth,
        height: patch.height ?? prev.height,
        showTable: patch.showTable ?? prev.showTable,
        mounted: patch.mounted ?? prev.mounted,
        brushRange: patch.brushRange !== undefined ? patch.brushRange : prev.brushRange,
        reducedMotion: patch.reducedMotion ?? prev.reducedMotion,
        isRtl: patch.isRtl ?? prev.isRtl,
        scrubbingEnabled: patch.scrubbingEnabled ?? prev.scrubbingEnabled,
      }),
    );
  }
}
