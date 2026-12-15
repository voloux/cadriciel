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
    return first.slice(0, 2).toUpperCase();
  }
  const last = parts.at(-1);
  const firstChar = first.charAt(0);
  const lastChar = last !== undefined ? last.charAt(0) : "";
  return `${firstChar}${lastChar}`.toUpperCase();
}
