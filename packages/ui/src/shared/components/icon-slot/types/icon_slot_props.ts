import type { ReactNode } from "react";

import type { IconSize } from "@voloux/ui/primitives";

export interface IconSlotProps {
  readonly icon: ReactNode;
  readonly size?: IconSize | undefined;
  readonly color?: string | undefined;
  readonly strokeWidth?: number | undefined;
}
