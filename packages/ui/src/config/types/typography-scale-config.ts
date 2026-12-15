export interface TypographyScaleConfig {
  readonly fontFamily?:
    | {
        readonly display?: readonly string[] | undefined;
        readonly serif?: readonly string[] | undefined;
        readonly mono?: readonly string[] | undefined;
      }
    | undefined;
  readonly scaleRatio?: number | undefined;
  readonly weights?:
    | {
        readonly regular?: number | undefined;
        readonly medium?: number | undefined;
        readonly semibold?: number | undefined;
        readonly bold?: number | undefined;
      }
    | undefined;
  readonly lineHeightScale?: number | undefined;
  readonly letterSpacingOffset?: number | undefined;
  readonly tabularNumerals?: boolean | undefined;
  readonly opticalSizing?: boolean | undefined;
  readonly maxFontScale?: number | undefined;
}
