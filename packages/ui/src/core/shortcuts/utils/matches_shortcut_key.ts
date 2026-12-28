/**
 * Whether a key press means the key of a shortcut, such as `"k"`, `"?"`, or `"escape"`. What the
 * key types counts, because layouts such as Dvorak have it in another place. The place on the
 * keyboard counts where the key cannot type it: without Latin letters, or with Shift and Option,
 * which turn digits and letters into signs.
 */
export function matchesShortcutKey(
  { code, key: typed }: { readonly code?: string | undefined; readonly key: string },
  key: string,
): boolean {
  if (typed.toLowerCase() === key.toLowerCase() || (key === "." && typed === ">")) {
    return true;
  }
  if (key.length !== 1) {
    return false;
  }
  if (key === "." || key === "\\") {
    return code === (key === "." ? "Period" : "Backslash") && !/^[a-z\d]$/iu.test(typed);
  }
  // A key that types another Latin letter or sign of its own stands for that one.
  const isLetter = /^[a-z]$/iu.test(key);
  const isOtherKey = isLetter ? /^[ -~]$/u : /^[a-z\d]$/iu;
  return code === `${isLetter ? "Key" : "Digit"}${key.toUpperCase()}` && !isOtherKey.test(typed);
}
