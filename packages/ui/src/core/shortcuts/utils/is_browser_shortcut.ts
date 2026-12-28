/**
 * Whether a key belongs to the browser because Ctrl, Cmd, or Alt is held with it, as in
 * Alt+ArrowLeft for the previous page, Ctrl+0 for the normal zoom, and Cmd+1 for the first tab.
 * Controls that use arrow keys, digits, or letters leave these alone. Browsers have no use for
 * Alt+ArrowUp and Alt+ArrowDown, which open and close lists.
 */
export function isBrowserShortcut(event: {
  readonly key: string;
  readonly altKey?: boolean | undefined;
  readonly ctrlKey?: boolean | undefined;
  readonly metaKey?: boolean | undefined;
}): boolean {
  const { altKey, ctrlKey, key, metaKey } = event;
  const isVertical = key === "ArrowUp" || key === "ArrowDown";
  const moves = isVertical || /^(?:Arrow(?:Left|Right)|Home|End|Page(?:Up|Down))$/u.test(key);
  const isCharacter = key.length === 1 && key !== " ";
  if (!moves && !isCharacter) {
    return false;
  }
  return ctrlKey === true || metaKey === true || (altKey === true && !isVertical);
}
