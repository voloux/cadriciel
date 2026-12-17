import type { CommandPaletteItem } from "./command_palette_item.js";

export interface OrderedCommandItem {
  readonly item: CommandPaletteItem;
  readonly spans: ReadonlyArray<readonly [number, number]>;
  readonly labelQueries: readonly string[];
  readonly descriptionQueries: readonly string[];
}
