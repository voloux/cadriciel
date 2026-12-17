import type { ReactNode } from "react";

export interface RadioGroupOption<TValue extends string = string> {
  readonly value: TValue;
  readonly label: ReactNode;
  readonly description?: ReactNode | undefined;
  readonly disabled?: boolean | undefined;
}
