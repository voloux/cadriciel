import type { ReactNode } from "react";

export interface VisuallyHiddenProps {
  readonly as?: "span" | "div" | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly children?: ReactNode | undefined;
}
