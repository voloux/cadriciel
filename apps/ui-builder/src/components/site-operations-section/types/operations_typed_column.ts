import type { ReactNode } from "react";

export interface OperationsTypedColumn<T> {
  readonly id: string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly widthPx?: number | undefined;
  readonly renderCell?: ((row: T) => ReactNode) | undefined;
}
