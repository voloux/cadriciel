import { isValidElement } from "react";

import { Stack } from "../../stack/index.js";

import type { ReactNode } from "react";

/** Whether a card's header or footer is a single `Stack`, which then lays out the whole row. */
export function isStackElement(content: ReactNode): boolean {
  return isValidElement(content) && content.type === Stack;
}
