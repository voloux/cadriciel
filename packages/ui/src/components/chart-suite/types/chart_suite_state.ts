import type { ChartMark } from "./chart_mark.js";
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
  readonly marks: readonly ChartMark[];
  readonly hiddenIds: readonly string[];
  readonly hoveredSeriesId: string | null;
  readonly hoveredIndex: number | null;
  readonly lastHoveredIndex: number | null;
  readonly pointerPos: ChartStagePointerPos | null;
  readonly measuredWidth: number;
  /** Known once a tooltip has been drawn. */
  readonly tooltipSize: { readonly width: number; readonly height: number } | undefined;
  readonly effectiveWidth: number;
  readonly height: number;
  readonly showTable: boolean;
  readonly mounted: boolean;
  readonly brushRange: readonly [number, number] | null;
  readonly isRadial: boolean;
  readonly isCartesian: boolean;
  readonly isGeometryHitTest: boolean;
  readonly yTicks: readonly ChartTickEntry[];
  readonly tooltipLeft: number;
  readonly tooltipTop: number;
  readonly reducedMotion: boolean;
  readonly scrubbingEnabled: boolean;
}
