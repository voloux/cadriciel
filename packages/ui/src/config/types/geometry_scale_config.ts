export interface GeometryScaleConfig {
  readonly density?: "compact" | "comfortable" | "spacious" | undefined;
  readonly concentricRadius?: boolean | undefined;
  readonly touchTargetMin?: number | undefined;
  readonly controlHeightRatio?: number | undefined;
  readonly borderRadiusCap?: number | undefined;
  readonly radiusMultiplier?: number | undefined;
  readonly concentricRadiusFloor?: number | undefined;
  readonly opticalIconPadding?: boolean | undefined;
}
