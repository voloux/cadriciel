import type { DropdownMenuItem } from "./dropdown_menu_item.js";

export interface DropdownMenuPanelProps {
  readonly items: readonly DropdownMenuItem[];
  readonly menuId: string;
  readonly level: number;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly selectOnPointerUp?: boolean | undefined;
  /** Tallest that the panel may get to stay in the window. */
  readonly maxHeight: number;
  /** `true` when the panel is that tall, so that its items have to scroll. */
  readonly needsScroll: boolean;
  readonly onCloseAll: () => void;
  readonly onCloseLevel: () => void;
  readonly onSelectItem: (item: DropdownMenuItem) => void;
}
