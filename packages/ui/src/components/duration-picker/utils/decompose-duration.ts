export function decomposeDuration(totalSeconds: number): {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
} {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return { hours, minutes, seconds };
}
