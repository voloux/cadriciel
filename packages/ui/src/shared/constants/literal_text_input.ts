/**
 * For fields whose text is compared or used as it is, such as a search, a code, or a password. The
 * keyboard of a phone writes no capitals and no other words, and no checker reads the text.
 */
export const literalTextInput = {
  autoCapitalize: "none",
  autoComplete: "off",
  autoCorrect: false,
  spellCheck: false,
} as const;
