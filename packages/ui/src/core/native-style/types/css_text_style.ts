/** The part of a CSS style that describes text. */
export interface CssTextStyle {
  readonly color?: string | undefined;
  readonly fontFamily?: string | undefined;
  readonly fontSize?: number | string | undefined;
  readonly fontStyle?: string | undefined;
  readonly fontVariantNumeric?: string | undefined;
  readonly fontWeight?: number | string | undefined;
  readonly letterSpacing?: number | string | undefined;
  readonly lineHeight?: number | string | undefined;
  readonly textAlign?: string | undefined;
  readonly textDecoration?: number | string | undefined;
  readonly textDecorationColor?: string | undefined;
  readonly textTransform?: string | undefined;
  readonly whiteSpace?: string | undefined;
}
