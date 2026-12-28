import { matchesShortcutKey } from "@voloux/ui/core";

import type { PrimitiveKeyEvent } from "@voloux/ui/primitives";

/** Compares key presses with shortcuts such as `Mod+Shift+X`, where `Mod` is Command or Control. */
export class KeyShortcutMatcher {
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
      matchesShortcutKey(event, key)
    );
  }
}
