import type { ShortcutKeyEvent } from "./shortcut_key_event.js";

export interface ShortcutOptions {
  readonly combo: string;
  readonly handler: (event: ShortcutKeyEvent) => void;
  readonly scopeDepth?: number | undefined;
  readonly allowInEditable?: boolean | undefined;
  readonly preventDefault?: boolean | undefined;
  readonly enabled?: boolean | undefined;
}
