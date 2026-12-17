import type { ReactNode } from "react";

import type { DropdownMenuItemType } from "./dropdown_menu_item_type.js";

export interface DropdownMenuItem {
  readonly id: string;
  readonly label?: string | undefined;
  readonly type?: DropdownMenuItemType | undefined;
  readonly disabled?: boolean | undefined;
  readonly checked?: boolean | undefined;
  readonly shortcut?: string | undefined;
  readonly tone?: "neutral" | "danger" | undefined;
  readonly icon?: ReactNode | undefined;
  readonly children?: readonly DropdownMenuItem[] | undefined;
  readonly onSelect?: (() => void) | undefined;
}
