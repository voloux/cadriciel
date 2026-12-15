import type { ReactNode } from "react";

export interface BreadcrumbItem {
  readonly id?: string | undefined;
  readonly label: string;
  readonly href?: string | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly icon?: ReactNode | undefined;
}
