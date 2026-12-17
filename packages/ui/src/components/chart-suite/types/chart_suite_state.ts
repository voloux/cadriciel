import type { ChartSeries } from "./chart_series.js";
import type { ChartStagePointerPos } from "./chart_stage_pointer_pos.js";
import type { ChartTickEntry } from "./chart_tick_entry.js";
import type { ChartType } from "./chart_type.js";

export interface ChartSuiteState {
  readonly type: ChartType;
  readonly series: readonly ChartSeries[];
  readonly visibleSeries: readonly ChartSeries[];
  readonly inspectedSeries: readonly ChartSeries[];
  readonly categories: readonly string[];
  readonly hiddenIds: readonly string[];
  readonly hoveredSeriesId: string | null;
  readonly hoveredIndex: number | null;
  readonly lastHoveredIndex: number | null;
  readonly pointerPos: ChartStagePointerPos | null;
  readonly measuredWidth: number;
  readonly effectiveWidth: number;
  readonly height: number;
  readonly showTable: boolean;
  readonly mounted: boolean;
  readonly brushRange: readonly [number, number] | null;
  readonly isRadial: boolean;
  readonly isCartesian: boolean;
  readonly isGeometryHitTest: boolean;
  readonly yTicks: readonly ChartTickEntry[];
  readonly canvasSummary: string;
  readonly tooltipLeft: number;
  readonly tooltipTop: number;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
  readonly scrubbingEnabled: boolean;
}
