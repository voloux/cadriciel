import type { ReactNode } from "react";

export interface NavigationRailItem {
  readonly id: string;
  readonly label: string;
  readonly icon: ReactNode;
  readonly activeIcon?: ReactNode | undefined;
  readonly badge?: number | string | undefined;
  readonly disabled?: boolean | undefined;
  readonly href?: string | undefined;
}
