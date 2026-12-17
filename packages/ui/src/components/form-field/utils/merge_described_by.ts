/**
 * Joins `aria-describedby` id lists. A control inside a `FormField` that also receives its own
 * `ariaDescribedBy` must keep the field's error/hint ids, not replace them.
 */
export function mergeDescribedBy(
  ...idLists: ReadonlyArray<string | undefined>
): string | undefined {
  const ids: string[] = [];
  for (const list of idLists) {
    if (list === undefined) {
      continue;
    }
    for (const id of list.split(/\s+/)) {
      if (id.length > 0 && !ids.includes(id)) {
        ids.push(id);
      }
    }
  }
  return ids.length > 0 ? ids.join(" ") : undefined;
}
