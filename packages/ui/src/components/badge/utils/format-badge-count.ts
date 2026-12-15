export function formatBadgeCount(count: number, max: number): string {
  const safeMax = Math.max(0, Math.floor(max));
  if (count > safeMax) {
    return `${String(safeMax)}+`;
  }
  return String(Math.floor(count));
}
