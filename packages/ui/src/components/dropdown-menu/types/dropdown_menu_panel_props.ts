import type { DropdownMenuItem } from "./dropdown_menu_item.js";

export interface DropdownMenuPanelProps {
  readonly items: readonly DropdownMenuItem[];
  readonly menuId: string;
  readonly level: number;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly selectOnPointerUp?: boolean | undefined;
  readonly onCloseAll: () => void;
  readonly onCloseLevel: () => void;
  readonly onSelectItem: (item: DropdownMenuItem) => void;
}
