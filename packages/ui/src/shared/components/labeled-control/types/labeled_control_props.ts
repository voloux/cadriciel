import type { ReactElement, ReactNode } from "react";

import type { PressablePrimitiveProps, PrimitiveStyle } from "@voloux/ui/primitives";

export interface LabeledControlProps extends Omit<
  PressablePrimitiveProps,
  "ariaLabelledBy" | "children" | "focusRing" | "href" | "passive" | "render" | "type"
> {
  readonly role: "checkbox" | "radio" | "switch";
  /** The drawn box, dot, or track. */
  readonly children: ReactElement;
  readonly label: ReactNode;
  readonly labelSize: { readonly fontSize: number; readonly lineHeight: number };
  readonly description: ReactNode;
  /** Id for the description. The control points to it with `ariaDescribedBy`. */
  readonly descriptionId: string;
  /** Style of the box around the label and the description. */
  readonly textStyle?: PrimitiveStyle | undefined;
  readonly onPress: () => void;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
}
