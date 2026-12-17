import type { ReactElement } from "react";

export interface SidebarCollapsibleProps {
  readonly open: boolean;
  readonly children: ReactElement;
}
