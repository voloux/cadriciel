import type { ReactNode } from "react";

import type { NativeGridPlan } from "@voloux/ui/core";

export interface NativeGridProps {
  readonly plan: NativeGridPlan;
  /** Whether the rows share out the height of the container. */
  readonly fills: boolean;
  readonly children?: ReactNode | undefined;
}
