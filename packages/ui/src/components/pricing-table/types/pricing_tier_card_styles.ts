import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface PricingTierCardStyles {
  readonly cardStyle: PrimitiveStyle;
  readonly topColumnStyle: PrimitiveStyle;
  readonly headerRowStyle: PrimitiveStyle;
  readonly tierNameTextStyle: PrimitiveStyle;
  readonly badgeBoxStyle: PrimitiveStyle;
  readonly badgeTextStyle: PrimitiveStyle;
  readonly descriptionTextStyle: PrimitiveStyle;
  readonly priceRowStyle: PrimitiveStyle;
  readonly priceInlineStyle: PrimitiveStyle;
  readonly priceTextStyle: PrimitiveStyle;
  readonly srOnlyStyle: PrimitiveStyle;
  readonly periodSuffixTextStyle: PrimitiveStyle;
  readonly dividerStyle: PrimitiveStyle;
  readonly featuresListStyle: PrimitiveStyle;
  readonly ctaMotionStyle: PrimitiveStyle;
  readonly ctaButtonStyle: PrimitiveStyle;
  readonly ctaTextStyle: PrimitiveStyle;
  readonly resolveFeatureRowStyle: (included: boolean) => PrimitiveStyle;
  readonly resolveFeatureIconColor: (included: boolean) => string;
  readonly resolveFeatureTextStyle: (included: boolean) => PrimitiveStyle;
}
