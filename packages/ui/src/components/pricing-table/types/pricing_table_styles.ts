import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PricingTableStyles {
  readonly rootStyle: PrimitiveStyle;
  readonly toggleRowStyle: PrimitiveStyle;
  readonly cycleGroupStyle: PrimitiveStyle;
  readonly cycleIndicatorBaseStyle: PrimitiveStyle;
  readonly savingsBumpStyle: PrimitiveStyle;
  readonly gridStyle: PrimitiveStyle;
  readonly resolveCycleButtonStyle: (selected: boolean, indicatorReady: boolean) => PrimitiveStyle;
  readonly resolveCycleLabelStyle: (selected: boolean) => PrimitiveStyle;
  readonly resolveSavingsTextStyle: (selected: boolean) => PrimitiveStyle;
}
