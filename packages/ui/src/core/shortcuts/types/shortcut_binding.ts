import type { ShortcutKeyEvent } from "./shortcut_key_event.js";

export interface ShortcutBinding {
  readonly id: symbol;
  readonly combo: string;
  readonly steps: ReadonlyArray<{
    readonly key: string;
    readonly mod: boolean;
    readonly ctrl: boolean;
    readonly meta: boolean;
    readonly alt: boolean;
    readonly shift: boolean;
  }>;
  readonly scopeDepth: number;
  readonly allowInEditable: boolean;
  readonly preventDefault: boolean;
  readonly handler: (event: ShortcutKeyEvent) => void;
}
