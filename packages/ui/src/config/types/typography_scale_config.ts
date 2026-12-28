export interface TypographyScaleConfig {
  readonly fontFamily?:
    | {
        readonly display?: readonly string[] | undefined;
        readonly serif?: readonly string[] | undefined;
        readonly mono?: readonly string[] | undefined;
      }
    | undefined;
  readonly roles?:
    | {
        readonly body?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly heading?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly ui?: "sans" | "display" | "serif" | "mono" | undefined;
        readonly quote?: "sans" | "display" | "serif" | "mono" | undefined;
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
  readonly headingLetterSpacing?: number | undefined;
  readonly headingTransform?: "none" | "uppercase" | undefined;
  readonly uiTransform?: "none" | "uppercase" | undefined;
  readonly overlineTransform?: "none" | "uppercase" | undefined;
  readonly tabularNumerals?: boolean | undefined;
  readonly opticalSizing?: boolean | undefined;
  readonly maxFontScale?: number | undefined;
  readonly preventWeightShift?: boolean | undefined;
  readonly textWrapHeadings?: "balance" | "wrap" | undefined;
  readonly textWrapBody?: "pretty" | "wrap" | undefined;
}
