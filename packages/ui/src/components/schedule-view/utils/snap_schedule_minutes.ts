export function snapScheduleMinutes(raw: number, snapInterval: number): number {
  const safeSnap = Math.max(1, snapInterval);
  return Math.round(raw / safeSnap) * safeSnap;
}
