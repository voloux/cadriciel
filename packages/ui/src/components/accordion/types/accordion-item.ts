import type { ReactNode } from "react";

export interface AccordionItem {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string | undefined;
  readonly content: ReactNode;
  readonly disabled?: boolean | undefined;
}
