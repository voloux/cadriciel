export function applyKanbanHorizontalEdgeScroll(node: unknown, deltaX: number): void {
  if (
    deltaX !== 0 &&
    typeof node === "object" &&
    node !== null &&
    "scrollLeft" in node &&
    typeof node.scrollLeft === "number"
  ) {
    Reflect.set(node, "scrollLeft", node.scrollLeft + deltaX);
  }
}
