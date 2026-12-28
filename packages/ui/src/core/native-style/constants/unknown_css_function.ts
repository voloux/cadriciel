/** The CSS functions that React Native does not understand in colors, lengths, and gradients. */
export const UNKNOWN_CSS_FUNCTION =
  /(?:^|[^\w-])(?:calc|min|max|clamp|env|var|anchor|anchor-size|oklch|oklab|lch|lab|color|color-mix|light-dark)\(/iu;
