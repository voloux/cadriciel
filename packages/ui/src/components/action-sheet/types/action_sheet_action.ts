import type { ReactNode } from "react";

export interface ActionSheetAction {
  readonly id: string;
  readonly label: string;
  readonly tone?: "default" | "destructive" | undefined;
  readonly disabled?: boolean | undefined;
  readonly icon?: ReactNode | undefined;
  readonly onPress?: (() => void) | undefined;
}
