import type { ReactNode } from "react";

export interface NativeGridCell {
  readonly key: string;
  readonly node: ReactNode;
  readonly row: number;
  readonly column: number;
  readonly span: number;
}
