import type { KbdKeyItem } from "../types/kbd_key_item.js";
import type { KbdSequence } from "../types/kbd_sequence.js";

export function formatKbdSequence(keys: readonly string[], isApple: boolean): KbdSequence {
  const counts = new Map<string, number>();
  const items: KbdKeyItem[] = [];
  const spokenParts: string[] = [];

  for (const rawKey of keys) {
    const seen = (counts.get(rawKey) ?? 0) + 1;
    counts.set(rawKey, seen);
    const normalized = rawKey.trim().toLowerCase();

    let label: string;
    let spoken: string;

    switch (normalized) {
      case "mod": {
        label = isApple ? "⌘" : "Ctrl";
        spoken = isApple ? "Command" : "Control";
        break;
      }
      case "cmd":
      case "command":
      case "meta": {
        label = isApple ? "⌘" : "Win";
        spoken = isApple ? "Command" : "Meta";
        break;
      }
      case "ctrl":
      case "control": {
        label = isApple ? "⌃" : "Ctrl";
        spoken = "Control";
        break;
      }
      case "alt":
      case "option": {
        label = isApple ? "⌥" : "Alt";
        spoken = isApple ? "Option" : "Alt";
        break;
      }
      case "shift": {
        label = isApple ? "⇧" : "Shift";
        spoken = "Shift";
        break;
      }
      case "enter":
      case "return": {
        label = "↵";
        spoken = "Enter";
        break;
      }
      case "esc":
      case "escape": {
        label = "Esc";
        spoken = "Escape";
        break;
      }
      case "tab": {
        label = "⇥";
        spoken = "Tab";
        break;
      }
      case "backspace": {
        label = "⌫";
        spoken = "Backspace";
        break;
      }
      case "delete": {
        // Apple keyboards label the backward-delete key "delete"; elsewhere Delete is the separate
        // forward-delete key and must not be drawn as Backspace.
        label = isApple ? "⌫" : "Del";
        spoken = "Delete";
        break;
      }
      case "space": {
        label = "Space";
        spoken = "Space";
        break;
      }
      case "up":
      case "arrowup": {
        label = "↑";
        spoken = "Up Arrow";
        break;
      }
      case "down":
      case "arrowdown": {
        label = "↓";
        spoken = "Down Arrow";
        break;
      }
      case "left":
      case "arrowleft": {
        label = "←";
        spoken = "Left Arrow";
        break;
      }
      case "right":
      case "arrowright": {
        label = "→";
        spoken = "Right Arrow";
        break;
      }
      default: {
        const display = rawKey.length === 1 ? rawKey.toUpperCase() : rawKey;
        label = display;
        spoken = display;
        break;
      }
    }

    items.push({ id: `kbd-${rawKey}-${String(seen)}`, raw: rawKey, label, spoken });
    spokenParts.push(spoken);
  }

  return { items, ariaLabel: spokenParts.join(" + ") };
}
