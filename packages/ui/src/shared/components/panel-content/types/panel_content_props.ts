import type { ReactNode } from "react";

import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

export interface PanelContentProps extends Pick<
  BoxProps,
  | "onLostPointerCapture"
  | "onPointerCancel"
  | "onPointerDown"
  | "onPointerMove"
  | "onPointerUp"
  | "ref"
  | "swipeDirections"
> {
  /** The style of the panel, with its `padding` and the `gap` between its parts. */
  readonly panelStyle: PrimitiveStyle;
  /** Whether a part of the panel that does not scroll stands above the content. */
  readonly hasHeader: boolean;
  /** Whether a part of the panel that does not scroll stands below the content. */
  readonly hasFooter: boolean;
  /** Id of the title, which names the content while it takes the focus. */
  readonly ariaLabelledBy?: string | undefined;
  readonly gap?: number | string | undefined;
  readonly children?: ReactNode | undefined;
}
