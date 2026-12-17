export function formatBadgeCount(count: number, max: number, locale?: string): string {
  const safeMax = Math.max(0, Math.floor(max));
  const safeCount = Math.floor(count);
  const useIntl =
    (locale !== undefined && !locale.toLowerCase().startsWith("en")) ||
    safeCount >= 1000 ||
    safeMax >= 1000;
  if (useIntl) {
    try {
      const fmt = new Intl.NumberFormat(locale ?? "en-US");
      if (safeCount > safeMax) {
        return `${fmt.format(safeMax)}+`;
      }
      return fmt.format(safeCount);
    } catch {
      // Fall through to plain formatting
    }
  }
  if (safeCount > safeMax) {
    return `${String(safeMax)}+`;
  }
  return String(safeCount);
}
