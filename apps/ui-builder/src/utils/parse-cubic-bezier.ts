export function parseCubicBezier(
  raw: string,
): readonly [number, number, number, number] | undefined {
  const parts = raw
    .split(",")
    .map((entry) => Number(entry.trim()))
    .filter((entry) => Number.isFinite(entry));
  if (parts.length !== 4) {
    return undefined;
  }
  const [x1, y1, x2, y2] = parts;
  if (
    x1 === undefined ||
    y1 === undefined ||
    x2 === undefined ||
    y2 === undefined ||
    x1 < 0 ||
    x1 > 1 ||
    x2 < 0 ||
    x2 > 1
  ) {
    return undefined;
  }
  return [x1, y1, x2, y2];
}
