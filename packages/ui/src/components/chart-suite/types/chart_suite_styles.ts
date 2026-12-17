import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface ChartSuiteStyles {
  readonly palette: readonly string[];
  readonly gridColor: string;
  readonly crosshairColor: string;
  readonly sliceSeparatorColor: string;
  readonly brandColor: string;
  readonly rootStyle: PrimitiveStyle;
  readonly headerStyle: PrimitiveStyle;
  readonly titleStyle: PrimitiveStyle;
  readonly tableToggleStyle: PrimitiveStyle;
  readonly tableToggleTextStyle: PrimitiveStyle;
  readonly stageStyle: PrimitiveStyle;
  readonly brushStyle?: PrimitiveStyle | undefined;
  readonly sliceOverlayStyle: PrimitiveStyle;
  readonly sliceButtonStyle: PrimitiveStyle;
  readonly tooltipStyle: PrimitiveStyle;
  readonly tooltipTitleStyle: PrimitiveStyle;
  readonly tooltipRowStyle: PrimitiveStyle;
  readonly tooltipTextStyle: PrimitiveStyle;
  readonly tableFrameStyle: PrimitiveStyle;
  readonly tableHeaderRowStyle: PrimitiveStyle;
  readonly tableHeaderTextStyle: PrimitiveStyle;
  readonly tableDataRowStyle: PrimitiveStyle;
  readonly tableCategoryTextStyle: PrimitiveStyle;
  readonly tableValueTextStyle: PrimitiveStyle;
  readonly chartBodyColumnStyle: PrimitiveStyle;
  readonly chartBodyRowStyle: PrimitiveStyle;
  readonly yAxisStyle: PrimitiveStyle;
  readonly yTickBaseStyle: PrimitiveStyle;
  readonly measuredStageWrapStyle: PrimitiveStyle;
  readonly xAxisStyle: PrimitiveStyle;
  readonly xTickStyle: PrimitiveStyle;
  readonly legendContainerStyle: PrimitiveStyle;
  readonly legendTextStyle: PrimitiveStyle;
}
