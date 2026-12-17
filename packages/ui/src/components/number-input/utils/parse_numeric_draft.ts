/**
 * Parses what a user typed into a numeric field. Accepts "," as the decimal separator (most
 * European keyboards and the iOS decimal pad emit it) and rejects strings that `Number()` would
 * coerce but nobody means as a decimal number ("0x10", "Infinity", " ").
 */
export function parseNumericDraft(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}
