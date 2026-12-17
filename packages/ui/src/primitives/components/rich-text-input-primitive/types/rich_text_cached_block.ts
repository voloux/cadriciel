import type { ReactElement } from "react";

export interface RichTextCachedBlock {
  readonly index: number;
  readonly number: number;
  readonly isFirst: boolean;
  readonly element: ReactElement;
}
