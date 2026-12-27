import type { PrimitiveKeyEvent } from "@voloux/ui/primitives";

/** Compares key presses with shortcuts such as `Mod+Shift+X`, where `Mod` is Command or Control. */
export class KeyShortcutMatcher {
  static readonly #PLACES: ReadonlyMap<string, string> = new Map([
    [".", "Period"],
    ["\\", "Backslash"],
  ]);

  static matches(
    event: Pick<PrimitiveKeyEvent, "altKey" | "code" | "ctrlKey" | "key" | "metaKey" | "shiftKey">,
    shortcut: string,
    isApple: boolean,
  ): boolean {
    const parts = shortcut.split("+");
    const key = parts.at(-1) ?? "";
    const hasMod = isApple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
    const isPlain = !event.metaKey && !event.ctrlKey;
    return (
      (parts.includes("Mod") ? hasMod : isPlain) &&
      event.shiftKey === parts.includes("Shift") &&
      event.altKey === parts.includes("Alt") &&
      KeyShortcutMatcher.matchesKey(event, key)
    );
  }

  /**
   * What a key types counts, because layouts such as Dvorak have it in another place. The place on
   * the keyboard counts where the key cannot type it: without Latin letters, or with Shift and
   * Option, which turn digits and letters into signs.
   */
  static matchesKey(
    { code, key: typed }: { readonly code?: string | undefined; readonly key: string },
    key: string,
  ): boolean {
    if (typed.toLowerCase() === key.toLowerCase() || (key === "." && typed === ">")) {
      return true;
    }
    if (key.length > 1) {
      return false;
    }
    const isLetter = /^[a-z]$/iu.test(key);
    const isOtherKey = isLetter ? /^[ -~]$/u : /^[a-z\d]$/iu;
    const place =
      KeyShortcutMatcher.#PLACES.get(key) ?? `${isLetter ? "Key" : "Digit"}${key.toUpperCase()}`;
    return code === place && !isOtherKey.test(typed);
  }
}
