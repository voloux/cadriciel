export function applySortableEdgeScroll(node: unknown, deltaX: number, deltaY: number): void {
  if (typeof node === "object" && node !== null) {
    if (deltaX !== 0 && "scrollLeft" in node && typeof node.scrollLeft === "number") {
      Reflect.set(node, "scrollLeft", node.scrollLeft + deltaX);
    }
    if (deltaY !== 0 && "scrollTop" in node && typeof node.scrollTop === "number") {
      Reflect.set(node, "scrollTop", node.scrollTop + deltaY);
    }
  }
}
