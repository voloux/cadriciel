import type { ReactNode } from "react";

export interface SidebarItem {
  readonly id: string;
  readonly label: string;
  readonly icon?: ReactNode | undefined;
  readonly badge?: number | string | undefined;
  readonly disabled?: boolean | undefined;
  readonly href?: string | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly children?: readonly SidebarItem[] | undefined;
}
