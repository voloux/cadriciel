import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface NotificationCenterStyles {
  readonly frameStyle: PrimitiveStyle;
  readonly regionStyle: PrimitiveStyle;
  readonly headerRowStyle: PrimitiveStyle;
  readonly titleGroupStyle: PrimitiveStyle;
  readonly titleTextStyle: PrimitiveStyle;
  readonly unreadBadgeStyle: PrimitiveStyle;
  readonly unreadBadgeTextStyle: PrimitiveStyle;
  readonly controlsRowStyle: PrimitiveStyle;
  readonly filterListStyle: PrimitiveStyle;
  readonly filterIndicatorBaseStyle: PrimitiveStyle;
  readonly markAllButtonStyle: PrimitiveStyle;
  readonly markAllTextStyle: PrimitiveStyle;
  readonly pullRefreshStyle: PrimitiveStyle;
  readonly pullRefreshTextStyle: PrimitiveStyle;
  readonly emptyBoxStyle: PrimitiveStyle;
  readonly emptyTitleTextStyle: PrimitiveStyle;
  readonly emptyDescriptionTextStyle: PrimitiveStyle;
  readonly listScrollStyle: PrimitiveStyle;
  readonly listColumnStyle: PrimitiveStyle;
  readonly categoryHeaderStyle: PrimitiveStyle;
  readonly categoryTextStyle: PrimitiveStyle;
  readonly groupListStyle: PrimitiveStyle;
  readonly resolveFilterTabStyle: (selected: boolean, indicatorReady: boolean) => PrimitiveStyle;
  readonly resolveFilterTabTextStyle: (selected: boolean) => PrimitiveStyle;
}
