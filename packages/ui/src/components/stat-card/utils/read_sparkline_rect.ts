export function readSparklineRect(
  target: unknown,
): { readonly left: number; readonly width: number } | null {
  if (
    target !== null &&
    typeof target === "object" &&
    "getBoundingClientRect" in target &&
    typeof target.getBoundingClientRect === "function"
  ) {
    const rect: unknown = Reflect.apply(target.getBoundingClientRect, target, []);
    if (
      rect !== null &&
      typeof rect === "object" &&
      "left" in rect &&
      "width" in rect &&
      typeof rect.left === "number" &&
      typeof rect.width === "number" &&
      rect.width > 0
    ) {
      return { left: rect.left, width: rect.width };
    }
  }
  return null;
}
