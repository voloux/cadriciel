import { Children, isValidElement } from "react";

import type { ReactNode } from "react";

/**
 * The text of content, for places that take only a string. Text that a component draws by itself,
 * instead of taking it as its children, is not part of it.
 */
export function readNodeText(content: ReactNode): string | undefined {
  let text = "";
  let endsWithElement = false;
  for (const part of Children.toArray(content)) {
    if (isValidElement<{ readonly children?: ReactNode }>(part)) {
      const inner = readNodeText(part.props.children);
      if (inner !== undefined) {
        // Text runs on into an element, while two elements usually stand apart from each other.
        text += endsWithElement ? ` ${inner}` : inner;
        endsWithElement = true;
      }
    } else if (typeof part === "string" || typeof part === "number") {
      text += String(part);
      endsWithElement = false;
    }
  }
  const trimmed = text.replaceAll(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
