export function readTreeItemRect(
  node: unknown,
): { readonly top: number; readonly bottom: number; readonly height: number } | null {
  if (typeof node === "object" && node !== null && "getBoundingClientRect" in node) {
    const fn = node.getBoundingClientRect;
    if (typeof fn === "function") {
      const rect: unknown = Reflect.apply(fn, node, []);
      if (
        typeof rect === "object" &&
        rect !== null &&
        "top" in rect &&
        "bottom" in rect &&
        typeof rect.top === "number" &&
        typeof rect.bottom === "number"
      ) {
        return { top: rect.top, bottom: rect.bottom, height: rect.bottom - rect.top };
      }
    }
  }
  return null;
}
