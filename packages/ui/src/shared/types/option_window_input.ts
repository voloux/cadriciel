import type { RefObject } from "react";

export interface OptionWindowInput {
  /** An element that is mounted with the list, in the same document or shadow root. */
  readonly containerRef: RefObject<unknown>;
  readonly count: number;
  readonly activeIndex: number;
  /** The option marked with `aria-activedescendant`, or `undefined` while the list is closed. */
  readonly activeOptionId: string | undefined;
  /** Height of every row in pixels once only the rows in view are rendered. */
  readonly rowHeight: number;
  /** Space between two rows in pixels. */
  readonly gap: number;
  /** Height of the scroll area in pixels. */
  readonly viewportHeight: number;
}
