export function readSortableItemRect(
  node: unknown,
): {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
} | null {
  if (typeof node === "object" && node !== null && "getBoundingClientRect" in node) {
    const fn = node.getBoundingClientRect;
    if (typeof fn === "function") {
      const rect: unknown = Reflect.apply(fn, node, []);
      if (
        typeof rect === "object" &&
        rect !== null &&
        "left" in rect &&
        "right" in rect &&
        "top" in rect &&
        "bottom" in rect &&
        typeof rect.left === "number" &&
        typeof rect.right === "number" &&
        typeof rect.top === "number" &&
        typeof rect.bottom === "number"
      ) {
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      }
    }
  }
  return null;
}
