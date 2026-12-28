import type { ReactElement, ReactNode } from "react";

export interface UnwrappedTrigger {
  readonly content: ReactNode;
  /** The components around the content, from the outside to the inside. */
  readonly wrappers: readonly ReactElement[];
}
