import type { ReactNode } from "react";

export interface NativeGridItems {
  /** Positioned children that come before the first item, and so lie under it. */
  readonly before: readonly ReactNode[];
  readonly items: ReadonlyArray<{
    readonly key: string;
    readonly node: ReactNode;
    readonly gridColumn: unknown;
  }>;
  readonly after: readonly ReactNode[];
}
