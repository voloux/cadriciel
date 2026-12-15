import type { ReactNode } from "react";

export interface CommandPaletteItem {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
  readonly group?: string | undefined;
  readonly keywords?: readonly string[] | undefined;
  readonly shortcut?: string | undefined;
  readonly icon?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
  readonly children?: readonly CommandPaletteItem[] | undefined;
}
