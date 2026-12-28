/**
 * Finds the place of the cursor when the text that was just typed is shown in another form: between
 * the same letters and digits as before. Everything else, such as spaces and brackets, may have
 * changed, and so may the case of the letters.
 */
export function resolveCaret(typed: string, caret: number, shown: string): number {
  if (caret >= typed.length) {
    return shown.length;
  }
  const countable = /[\p{L}\p{M}\p{N}]/gu;
  const start = typed.slice(0, caret).match(countable) ?? [];
  const end = typed.slice(caret).match(countable) ?? [];
  const places = [...shown.matchAll(countable)];
  const characters = places.map(([character]) => character.toLowerCase()).join("");
  // What was typed may be refused, and what no longer fits may be cut off at the end.
  const isRefused =
    !characters.startsWith(start.join("").toLowerCase()) &&
    characters.endsWith(end.join("").toLowerCase());
  const count = isRefused ? places.length - end.length : start.length;
  const last = places[count - 1];
  const earliest = last === undefined ? 0 : last.index + last[0].length;
  const latest = places[count]?.index ?? shown.length;
  return Math.min(Math.max(caret, earliest), latest);
}
