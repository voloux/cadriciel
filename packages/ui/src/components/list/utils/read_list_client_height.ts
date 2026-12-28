export function readListClientHeight(node: unknown): number | null {
  if (
    typeof node === "object" &&
    node !== null &&
    "clientHeight" in node &&
    typeof node.clientHeight === "number" &&
    node.clientHeight > 0
  ) {
    return node.clientHeight;
  }
  return null;
}
