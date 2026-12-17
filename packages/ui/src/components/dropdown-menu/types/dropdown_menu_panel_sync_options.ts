import type { DropdownMenuItem } from "./dropdown_menu_item.js";

export interface DropdownMenuPanelSyncOptions {
  readonly items: readonly DropdownMenuItem[];
  readonly level: number;
  readonly isRtl: boolean;
  readonly onCloseAll: () => void;
  readonly onCloseLevel: () => void;
  readonly onSelectItem: (item: DropdownMenuItem) => void;
}
