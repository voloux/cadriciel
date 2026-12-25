import type { RefObject } from "react";

export interface SubmenuPositionOptions {
  /** Id of the item whose submenu is open, or `null`. */
  readonly openItemId: string | null;
  readonly itemRef: RefObject<unknown>;
  /** The positioned element around the panel that the item is in. The submenu is placed in it. */
  readonly panelRef: RefObject<unknown>;
  /** Distance from the edge of a panel to its first item. */
  readonly inset: number;
}
