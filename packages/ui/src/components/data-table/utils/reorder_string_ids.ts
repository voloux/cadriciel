export function reorderStringIds(
  ids: readonly string[],
  fromId: string,
  toId: string,
): readonly string[] {
  const fromIdx = ids.indexOf(fromId);
  const toIdx = ids.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
    return ids;
  }
  const next = [...ids];
  const [moved] = next.splice(fromIdx, 1);
  if (moved !== undefined) {
    next.splice(toIdx, 0, moved);
  }
  return next;
}
