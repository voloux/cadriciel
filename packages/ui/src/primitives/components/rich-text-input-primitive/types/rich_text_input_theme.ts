/** Resolved visual tokens the rich text surface renders with on every platform. */
export interface RichTextInputTheme {
  readonly fontFamily: string;
  readonly headingFontFamily: string;
  readonly monoFontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly headingSizes: readonly [number, number, number];
  readonly headingWeight: number;
  readonly boldWeight: number;
  readonly textColor: string;
  readonly mutedColor: string;
  readonly placeholderColor: string;
  readonly linkColor: string;
  readonly markerColor: string;
  readonly syntaxColor: string;
  readonly codeBackground: string;
  readonly codeColor: string;
  readonly codeBlockBackground: string;
  readonly codeBlockBorder: string;
  readonly quoteBorderColor: string;
  readonly quoteColor: string;
  readonly dividerColor: string;
  readonly checkboxBorderColor: string;
  readonly checkboxCheckedBackground: string;
  readonly checkboxCheckColor: string;
  readonly radius: number;
  /** Width of borders and dividers in pixels. Default `1`. */
  readonly borderWidth?: number | undefined;
  readonly blockSpacing: number;
  readonly listIndent: number;
  readonly padding: number;
}
