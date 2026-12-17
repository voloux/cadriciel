import type { ReactNode } from "react";

export interface IconSlotProps {
  readonly icon: ReactNode;
  readonly size?: number | undefined;
  readonly color?: string | undefined;
  readonly strokeWidth?: number | undefined;
}
