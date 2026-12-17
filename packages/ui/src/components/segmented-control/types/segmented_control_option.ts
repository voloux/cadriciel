import type { ReactNode } from "react";

export interface SegmentedControlOption<TValue extends string = string> {
  readonly value: TValue;
  readonly label: ReactNode;
  readonly icon?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
}
