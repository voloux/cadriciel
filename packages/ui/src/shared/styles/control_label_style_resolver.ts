import { Children } from "react";

import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * Keeps a long label inside its control: the label ends in an ellipsis and its icons keep their
 * size. Without it, a centered label is cut off at both ends.
 */
export class ControlLabelStyleResolver {
  /** For the outermost element of the control, which may not get wider than its container. */
  static readonly CONTROL: PrimitiveStyle = { maxWidth: "100%" };
  /** For every element between the control and its label. */
  static readonly WRAPPER: PrimitiveStyle = { minWidth: 0, maxWidth: "100%" };
  /** For the icons next to the label. */
  static readonly ICON: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
  };

  /** One line for plain text, unless the control's own style lets the text wrap. */
  static resolveLineLimit(label: ReactNode, style?: PrimitiveStyle): number | undefined {
    const wraps = style?.whiteSpace !== undefined && style.whiteSpace !== "nowrap";
    const isText = Children.toArray(label).every(
      (child) => typeof child === "string" || typeof child === "number",
    );
    return isText && !wraps ? 1 : undefined;
  }
}
