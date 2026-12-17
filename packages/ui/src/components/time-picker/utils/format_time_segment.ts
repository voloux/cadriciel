export function formatTimeSegment(value: number): string {
  const safe = Math.max(0, Math.floor(value));
  return safe < 10 ? `0${String(safe)}` : String(safe);
}
