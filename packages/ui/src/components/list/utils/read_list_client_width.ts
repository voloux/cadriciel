export function readListClientWidth(node: unknown): number | null {
  if (
    typeof node === "object" &&
    node !== null &&
    "clientWidth" in node &&
    typeof node.clientWidth === "number" &&
    node.clientWidth > 0
  ) {
    return node.clientWidth;
  }
  return null;
}
