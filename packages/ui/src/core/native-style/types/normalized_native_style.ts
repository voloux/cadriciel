export interface NormalizedNativeStyle {
  /** What a React Native `View` accepts. */
  readonly viewStyle: Record<string, unknown>;
  /** The text part, which only a React Native `Text` accepts. */
  readonly extractedTextStyle: Record<string, unknown>;
}
