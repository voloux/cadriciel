import { BaseModel, ChartScaleEngine } from "@voloux/ui/core";

import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";
import { ChartGeometry } from "../utils/chart_geometry.js";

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
        measuredWidth: 0,
        tooltipSize: undefined,
        explicitWidth: resolved.explicitWidth,
        height: resolved.height,
        showTable: false,
        mounted: resolved.reducedMotion,
        brushRange: null,
        reducedMotion: resolved.reducedMotion,
        scrubbingEnabled: resolved.scrubbingEnabled,
      }),
    );
    this.#explicitWidth = resolved.explicitWidth;
  }

  static #computeYTicks(
    type: ChartType,
    isCartesian: boolean,
    visibleSeries: readonly ChartSeries[],
    width: number,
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
    const plot = ChartGeometry.resolvePlot(type, width, height);
    const scale = ChartScaleEngine.computeChartScales({
      values,
      range: [plot.bottom, plot.top],
      includeZero: type === "bar" || type === "area",
    });
    return [...scale.ticks]
      .toReversed()
      .map((tick) => ({ value: tick, y: Math.round(scale.mapValue(tick)) }));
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
    readonly tooltipSize: ChartSuiteState["tooltipSize"];
    readonly explicitWidth?: number | undefined;
    readonly height: number;
    readonly showTable: boolean;
    readonly mounted: boolean;
    readonly brushRange: readonly [number, number] | null;
    readonly reducedMotion: boolean;
    readonly scrubbingEnabled: boolean;
  }): ChartSuiteState {
    // Wide axis labels and narrow containers leave less room than an app may have asked for.
    const effectiveWidth =
      input.measuredWidth > 0
        ? Math.min(input.explicitWidth ?? input.measuredWidth, input.measuredWidth)
        : (input.explicitWidth ?? chartSuiteDefaults.stageWidth);
    const visibleSeries = input.series.filter((s) => !input.hiddenIds.includes(s.id));
    const isRadial = input.type === "pie" || input.type === "donut";
    const isCartesian =
      input.type === "bar" ||
      input.type === "line" ||
      input.type === "area" ||
      input.type === "scatter";
    const isGeometryHitTest = isRadial || input.type === "scatter";
    const inspectedSeries = isRadial ? visibleSeries.slice(0, 1) : visibleSeries;
    const namedSeries = visibleSeries.length > 0 ? inspectedSeries : input.series.slice(0, 1);
    const categories = Array.from(
      { length: ChartGeometry.countCategories(namedSeries) },
      (_item, index) =>
        namedSeries.find((s) => s.data[index] !== undefined)?.data[index]?.label ?? "",
    );
    const marks = ChartGeometry.resolveMarks({
      type: input.type,
      series: visibleSeries,
      width: effectiveWidth,
      height: input.height,
    });
    const yTicks = ChartSuiteModel.#computeYTicks(
      input.type,
      isCartesian,
      visibleSeries,
      effectiveWidth,
      input.height,
    );

    const tooltipW = input.tooltipSize?.width ?? chartSuiteDefaults.estimatedTooltipWidth;
    const tooltipH = input.tooltipSize?.height ?? 28 + visibleSeries.length * 20;
    const anchor = input.pointerPos ??
      marks[input.hoveredIndex ?? -1] ?? { x: effectiveWidth / 2, y: input.height * 0.25 };
    const { x: anchorX, y: anchorY } = anchor;

    let tooltipLeft = anchorX + chartSuiteDefaults.tooltipOffset;
    if (tooltipLeft + tooltipW > effectiveWidth - chartSuiteDefaults.tooltipEdgePadding) {
      tooltipLeft = anchorX - tooltipW - chartSuiteDefaults.tooltipOffset;
    }
    const maxLeft = Math.max(
      chartSuiteDefaults.tooltipEdgePadding,
      effectiveWidth - tooltipW - chartSuiteDefaults.tooltipEdgePadding,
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
      marks,
      hiddenIds: input.hiddenIds,
      hoveredSeriesId: input.hoveredSeriesId,
      hoveredIndex: input.hoveredIndex,
      lastHoveredIndex: input.lastHoveredIndex,
      pointerPos: input.pointerPos,
      measuredWidth: input.measuredWidth,
      tooltipSize: input.tooltipSize,
      effectiveWidth,
      height: input.height,
      showTable: input.showTable,
      mounted: input.mounted,
      brushRange: input.brushRange,
      isRadial,
      isCartesian,
      isGeometryHitTest,
      yTicks,
      tooltipLeft,
      tooltipTop,
      reducedMotion: input.reducedMotion,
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
        tooltipSize: current.tooltipSize,
        explicitWidth: options.explicitWidth,
        height: options.height,
        showTable: current.showTable,
        mounted: current.mounted || options.reducedMotion,
        brushRange: current.brushRange,
        reducedMotion: options.reducedMotion,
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

  setTooltipSize(width: number, height: number): void {
    const prev = this.getState().tooltipSize;
    const size = { width: Math.ceil(width), height: Math.ceil(height) };
    if (size.width > 0 && (prev?.width !== size.width || prev.height !== size.height)) {
      this.#commit({ tooltipSize: size });
    }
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
        tooltipSize: patch.tooltipSize ?? prev.tooltipSize,
        explicitWidth: this.#explicitWidth,
        height: patch.height ?? prev.height,
        showTable: patch.showTable ?? prev.showTable,
        mounted: patch.mounted ?? prev.mounted,
        brushRange: patch.brushRange !== undefined ? patch.brushRange : prev.brushRange,
        reducedMotion: patch.reducedMotion ?? prev.reducedMotion,
        scrubbingEnabled: patch.scrubbingEnabled ?? prev.scrubbingEnabled,
      }),
    );
  }
}
