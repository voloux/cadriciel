import type { ReactNode } from "react";

export interface AccordionItemPanelProps {
  readonly open: boolean;
  readonly animateLayout: boolean;
  readonly headerId: string;
  readonly panelId: string;
  readonly testId: string | undefined;
  readonly paddingInline: number;
  /** Space between the header, which has a fill while it is hovered, and the content. */
  readonly paddingTop?: number | undefined;
  readonly paddingBottom: number;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly color: string;
  readonly children: ReactNode;
}
