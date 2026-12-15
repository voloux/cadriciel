import type { ReactNode } from "react";

export interface ContextMenuItem {
  readonly id: string;
  readonly label?: string | undefined;
  readonly type?: "action" | "header" | "separator" | undefined;
  readonly disabled?: boolean | undefined;
  readonly shortcut?: string | undefined;
  readonly tone?: "neutral" | "danger" | undefined;
  readonly icon?: ReactNode | undefined;
  readonly onSelect?: (() => void) | undefined;
}
