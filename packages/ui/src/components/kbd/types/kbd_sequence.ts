import type { KbdKeyItem } from "./kbd_key_item.js";

export interface KbdSequence {
  readonly items: readonly KbdKeyItem[];
  readonly ariaLabel: string;
}
