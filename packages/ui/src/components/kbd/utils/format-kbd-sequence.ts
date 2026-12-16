import type { KbdKeyItem } from "../types/kbd-key-item.js";

function formatSingleKey(
  rawKey: string,
  isApple: boolean,
): { readonly label: string; readonly spoken: string } {
  const normalized = rawKey.trim().toLowerCase();

  switch (normalized) {
    case "mod": {
      return isApple ? { label: "⌘", spoken: "Command" } : { label: "Ctrl", spoken: "Control" };
    }
    case "cmd":
    case "command":
    case "meta": {
      return isApple ? { label: "⌘", spoken: "Command" } : { label: "Win", spoken: "Meta" };
    }
    case "ctrl":
    case "control": {
      return isApple ? { label: "⌃", spoken: "Control" } : { label: "Ctrl", spoken: "Control" };
    }
    case "alt":
    case "option": {
      return isApple ? { label: "⌥", spoken: "Option" } : { label: "Alt", spoken: "Alt" };
    }
    case "shift": {
      return isApple ? { label: "⇧", spoken: "Shift" } : { label: "Shift", spoken: "Shift" };
    }
    case "enter":
    case "return": {
      return { label: "↵", spoken: "Enter" };
    }
    case "esc":
    case "escape": {
      return { label: "Esc", spoken: "Escape" };
    }
    case "tab": {
      return { label: "⇥", spoken: "Tab" };
    }
    case "backspace": {
      return { label: "⌫", spoken: "Backspace" };
    }
    case "delete": {
      // Apple keyboards label the backward-delete key "delete"; elsewhere Delete is the separate
      // forward-delete key and must not be drawn as Backspace.
      return isApple ? { label: "⌫", spoken: "Delete" } : { label: "Del", spoken: "Delete" };
    }
    case "space": {
      return { label: "Space", spoken: "Space" };
    }
    case "up":
    case "arrowup": {
      return { label: "↑", spoken: "Up Arrow" };
    }
    case "down":
    case "arrowdown": {
      return { label: "↓", spoken: "Down Arrow" };
    }
    case "left":
    case "arrowleft": {
      return { label: "←", spoken: "Left Arrow" };
    }
    case "right":
    case "arrowright": {
      return { label: "→", spoken: "Right Arrow" };
    }
    default: {
      const display = rawKey.length === 1 ? rawKey.toUpperCase() : rawKey;
      return { label: display, spoken: display };
    }
  }
}

export function formatKbdSequence(
  keys: readonly string[],
  isApple: boolean,
): { readonly items: readonly KbdKeyItem[]; readonly ariaLabel: string } {
  const counts = new Map<string, number>();
  const items: KbdKeyItem[] = [];
  const spokenParts: string[] = [];

  for (const rawKey of keys) {
    const seen = (counts.get(rawKey) ?? 0) + 1;
    counts.set(rawKey, seen);
    const formatted = formatSingleKey(rawKey, isApple);
    items.push({
      id: `kbd-${rawKey}-${String(seen)}`,
      raw: rawKey,
      label: formatted.label,
      spoken: formatted.spoken,
    });
    spokenParts.push(formatted.spoken);
  }

  return { items, ariaLabel: spokenParts.join(" + ") };
}
