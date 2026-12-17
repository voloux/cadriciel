import type { ReactNode } from "react";

export interface BottomTabItem {
  readonly id: string;
  readonly label: string;
  readonly icon: ReactNode;
  readonly activeIcon?: ReactNode | undefined;
  readonly badge?: number | string | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
}
