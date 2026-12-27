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
  /** The point that the panel grows from. */
  readonly transformOrigin: string;
  /** `true` while the whole menu goes away, together with the submenus that are open. */
  readonly isExiting: boolean;
  readonly onCloseAll: () => void;
  readonly onCloseLevel: () => void;
  readonly onSelectItem: (item: DropdownMenuItem) => void;
}
