import type { ReactNode } from "react";

export interface MasonryItem {
  readonly key: string;
  readonly content: ReactNode;
  readonly estimatedHeight?: number | undefined;
}
