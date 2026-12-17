import type { CommandPaletteItem } from "./command_palette_item.js";
import type { OrderedCommandItem } from "./ordered_command_item.js";

export interface CommandPaletteState {
  readonly open: boolean;
  readonly query: string;
  readonly pageStack: readonly CommandPaletteItem[];
  readonly activeIndex: number;
  readonly clampedActiveIndex: number;
  readonly closeHovered: boolean;
  readonly pageDirection: "push" | "pop" | "none";
  readonly filteredItems: readonly OrderedCommandItem[];
  readonly activeParent: CommandPaletteItem | undefined;
  readonly activeItemId: string | undefined;
  readonly recentSet: ReadonlySet<string>;
}
