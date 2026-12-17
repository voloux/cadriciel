import type { ReactNode } from "react";

export interface TabItem<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
  readonly icon?: ReactNode | undefined;
  readonly badge?: number | string | undefined;
  readonly disabled?: boolean | undefined;
  readonly content?: ReactNode | undefined;
}
