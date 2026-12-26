import { Children, isValidElement } from "react";

import type { ReactNode } from "react";

/** Whether content holds more than plain text, so that there may be links or other controls in it. */
export function hasElements(content: ReactNode): boolean {
  return Children.toArray(content).some((part) => isValidElement(part));
}
