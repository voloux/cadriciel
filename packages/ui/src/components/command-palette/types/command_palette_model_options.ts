import type { CommandPaletteItem } from "./command_palette_item.js";

export interface CommandPaletteModelOptions {
  readonly open: boolean;
  readonly items: readonly CommandPaletteItem[];
  readonly recentIds?: readonly string[] | undefined;
}
