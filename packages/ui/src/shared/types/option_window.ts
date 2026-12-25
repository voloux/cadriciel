import type { ScrollMetrics } from "@voloux/ui/primitives";

export interface OptionWindow {
  /** Positions of the options to render. */
  readonly indices: readonly number[];
  /** `true` when only the rows in view are rendered, all of them at the given height. */
  readonly isWindowed: boolean;
  /** Height that stands for the rows left out above and below, `0` for none. */
  readonly spaceBefore: number;
  readonly spaceAfter: number;
  /** For the `ScrollViewPrimitive` that holds the rows. */
  readonly scrollRef: (node: unknown) => void;
  readonly onScroll: ((metrics: ScrollMetrics) => void) | undefined;
}
