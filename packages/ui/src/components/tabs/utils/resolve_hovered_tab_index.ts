export function resolveHoveredTabIndex(
  tabNodes: readonly unknown[],
  coord: number,
  isVertical: boolean,
  fallbackIndex: number,
): number {
  for (let i = 0; i < tabNodes.length; i += 1) {
    const node = tabNodes[i];
    if (typeof node !== "object" || node === null || !("getBoundingClientRect" in node)) {
      continue;
    }
    const candidate = node.getBoundingClientRect;
    if (typeof candidate !== "function") {
      continue;
    }
    const rect: unknown = candidate.call(node);
    if (typeof rect !== "object" || rect === null) {
      continue;
    }
    let start: unknown;
    let end: unknown;
    if (isVertical) {
      start = "top" in rect ? rect.top : undefined;
      end = "bottom" in rect ? rect.bottom : undefined;
    } else {
      start = "left" in rect ? rect.left : undefined;
      end = "right" in rect ? rect.right : undefined;
    }
    if (typeof start === "number" && typeof end === "number" && coord >= start && coord <= end) {
      return i;
    }
  }
  return fallbackIndex;
}
