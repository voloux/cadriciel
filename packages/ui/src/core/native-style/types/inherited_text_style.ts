/**
 * The text style a container hands down to its content on React Native, where styles do not
 * cascade.
 */
export interface InheritedTextStyle {
  readonly color?: string | undefined;
  readonly fontFamily?: string | undefined;
  readonly fontSize?: number | undefined;
  readonly fontStyle?: string | undefined;
  readonly fontVariant?: readonly string[] | undefined;
  readonly fontWeight?: string | number | undefined;
  readonly lineHeight?: number | undefined;
  readonly letterSpacing?: number | undefined;
  readonly textAlign?: string | undefined;
  readonly textDecorationLine?: string | undefined;
  readonly textTransform?: string | undefined;
  /** Not a style of `Text`: with `"nowrap"` the text gets one line and ends in an ellipsis. */
  readonly whiteSpace?: string | undefined;
}
