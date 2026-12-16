function firstCharacters(word: string, count: number): string {
  // String iteration yields whole code points, so astral characters (emoji, CJK extensions) are
  // not cut in half the way `slice` on UTF-16 units cuts them.
  let result = "";
  let taken = 0;
  for (const character of word) {
    if (taken >= count) {
      break;
    }
    result += character;
    taken += 1;
  }
  return result;
}

export function deriveAvatarInitials(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return "?";
  }
  const parts = trimmed.split(/\s+/u).filter((part) => part.length > 0);
  const first = parts[0];
  if (first === undefined) {
    return "?";
  }
  if (parts.length === 1) {
    return firstCharacters(first, 2).toUpperCase();
  }
  const last = parts.at(-1);
  const firstChar = firstCharacters(first, 1);
  const lastChar = last !== undefined ? firstCharacters(last, 1) : "";
  return `${firstChar}${lastChar}`.toUpperCase();
}
