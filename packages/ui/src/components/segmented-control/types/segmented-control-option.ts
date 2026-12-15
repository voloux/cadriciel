import type { ReactNode } from "react";

export interface SegmentedControlOption {
  readonly value: string;
  readonly label: ReactNode;
  readonly icon?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
}
