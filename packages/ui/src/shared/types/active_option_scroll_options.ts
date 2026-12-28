import type { RefObject } from "react";

export interface ActiveOptionScrollOptions {
  /** An element that is mounted with the list, in the same document or shadow root. */
  readonly containerRef: RefObject<unknown>;
  /** The option marked with `aria-activedescendant`, or `undefined` while the list is closed. */
  readonly activeOptionId: string | undefined;
  /** Scrolls to the option in a long list that has not rendered it. */
  readonly scrollToOption?: (() => void) | undefined;
}
