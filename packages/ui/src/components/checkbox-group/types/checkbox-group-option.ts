import type { ReactNode } from "react";

export interface CheckboxGroupOption {
  readonly value: string;
  readonly label: ReactNode;
  readonly description?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
}
