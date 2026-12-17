export function reorderSortableItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number,
): readonly T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = [...items];
  const moved = copy[fromIndex];
  if (moved === undefined) {
    return items;
  }
  copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}
