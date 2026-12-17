export function hasGetAttribute(
  node: object,
): node is { readonly getAttribute: (name: string) => unknown } {
  return "getAttribute" in node && typeof node.getAttribute === "function";
}
