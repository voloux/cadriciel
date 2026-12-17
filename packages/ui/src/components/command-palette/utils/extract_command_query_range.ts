export function extractCommandQueryRange(
  searchText: string,
  rangeStart: number,
  rangeEnd: number,
  spans: ReadonlyArray<readonly [number, number]>,
): readonly string[] {
  if (rangeEnd <= rangeStart) {
    return [];
  }
  const queries: string[] = [];
  const seen = new Set<string>();
  for (const [spanStart, spanEnd] of spans) {
    const overlapStart = Math.max(spanStart, rangeStart);
    const overlapEnd = Math.min(spanEnd, rangeEnd);
    if (overlapEnd > overlapStart) {
      const slice = searchText.slice(overlapStart, overlapEnd);
      if (slice.length > 0 && !seen.has(slice)) {
        seen.add(slice);
        queries.push(slice);
      }
    }
  }
  return queries;
}
