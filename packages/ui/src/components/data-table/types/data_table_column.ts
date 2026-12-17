import type { ReactNode } from "react";

export interface DataTableColumn<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> {
  readonly id: string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly pinned?: "left" | "right" | undefined;
  readonly align?: "start" | "center" | "end" | undefined;
  readonly widthPx?: number | undefined;
  readonly minWidthPx?: number | undefined;
  readonly editable?: boolean | undefined;
  readonly renderCell?: ((row: T) => ReactNode) | undefined;
}
