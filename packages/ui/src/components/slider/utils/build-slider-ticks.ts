export function buildSliderTicks(min: number, max: number, step: number): readonly number[] {
  const span = max - min;
  if (span <= 0 || step <= 0) {
    return [min];
  }

  const rawCount = Math.floor(span / step);
  const stride = rawCount > 20 ? Math.ceil(rawCount / 20) : 1;
  const ticks: number[] = [];

  for (let i = 0; i <= rawCount; i += stride) {
    const value = Math.round((min + i * step) * 1_000_000) / 1_000_000;
    ticks.push(Math.min(max, value));
  }

  const last = ticks.at(-1);
  if (last === undefined || last < max) {
    ticks.push(max);
  }

  return ticks;
}
