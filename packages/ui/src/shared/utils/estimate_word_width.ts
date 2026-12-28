/** Estimates how wide the longest word of a text is, for layouts that cannot measure it. */
export function estimateWordWidth(text: string | undefined, fontSize: number): number {
  if (text === undefined || text.length === 0) {
    return 0;
  }
  // Lines also end at hyphens, and next to Chinese, Japanese, and Korean letters.
  const words = text.split(/[\s\u200B\u2E80-\uD7A3\uF900-\uFAFF\uFF00-\uFF60-]+/u);
  const longest = Math.max(...words.map((word) => word.length));
  // An average letter is 0.6 times as wide as the text is high. No letter is wider than that.
  return Math.ceil(Math.max(1, longest * 0.6) * fontSize);
}
