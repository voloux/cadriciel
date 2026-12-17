import type { ReactNode } from "react";

export interface TreeBranchChildrenProps {
  readonly open: boolean;
  readonly animateLayout: boolean;
  readonly children: ReactNode;
}
