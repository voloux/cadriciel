import { TextPrimitive } from "@voloux/ui/primitives";

import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export function renderTextSlot(content: ReactNode, style?: PrimitiveStyle): ReactNode {
  if (typeof content === "string" || typeof content === "number") {
    return (
      <TextPrimitive as="span" style={style}>
        {content}
      </TextPrimitive>
    );
  }
  return content;
}
