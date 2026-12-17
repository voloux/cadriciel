import type { ReactNode } from "react";

export interface DataTableExpandedRowProps {
  readonly open: boolean;
  readonly animateLayout: boolean;
  readonly padding: number;
  readonly backgroundColor: string;
  readonly borderTopColor: string;
  readonly testId: string | undefined;
  readonly renderContent: () => ReactNode;
}
