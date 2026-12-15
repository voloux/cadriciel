const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const OKLCH_COLOR =
  /^oklch\(\s*(?:\d+(?:\.\d+)?%?)\s+(?:\d+(?:\.\d+)?)\s+(?:-?\d+(?:\.\d+)?(?:deg)?)\s*(?:\/\s*(?:\d+(?:\.\d+)?%?))?\s*\)$/;
const RGB_COLOR =
  /^rgba?\(\s*\d{1,3}(?:\.\d+)?\s*[,\s]\s*\d{1,3}(?:\.\d+)?\s*[,\s]\s*\d{1,3}(?:\.\d+)?(?:\s*[,/]\s*\d+(?:\.\d+)?%?)?\s*\)$/;
const HSL_COLOR =
  /^hsla?\(\s*-?\d+(?:\.\d+)?(?:deg)?\s*[,\s]\s*\d+(?:\.\d+)?%\s*[,\s]\s*\d+(?:\.\d+)?%(?:\s*[,/]\s*\d+(?:\.\d+)?%?)?\s*\)$/;

export function isValidColorInput(value: string): boolean {
  const trimmed = value.trim();
  return (
    HEX_COLOR.test(trimmed) ||
    OKLCH_COLOR.test(trimmed) ||
    RGB_COLOR.test(trimmed) ||
    HSL_COLOR.test(trimmed)
  );
}
