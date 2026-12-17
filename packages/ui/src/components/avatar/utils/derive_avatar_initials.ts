import { UnicodeTextHelper } from "@voloux/ui/core";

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
    const sliced = UnicodeTextHelper.sliceGraphemes(first, 0, 2);
    return sliced.length > 0 ? sliced.toUpperCase() : "?";
  }
  const last = parts.at(-1) ?? "";
  const firstGrapheme = UnicodeTextHelper.firstGrapheme(first);
  const lastGrapheme = UnicodeTextHelper.firstGrapheme(last);
  const combined = `${firstGrapheme}${lastGrapheme}`;
  return combined.length > 0 ? combined.toUpperCase() : "?";
}
