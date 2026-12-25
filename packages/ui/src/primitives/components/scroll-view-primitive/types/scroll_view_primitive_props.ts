import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { ScrollMetrics } from "./scroll_metrics.js";

export interface ScrollViewPrimitiveProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly horizontal?: boolean | undefined;
  readonly showScrollIndicator?: boolean | undefined;
  readonly scrollbar?: "native" | "overlay-thin" | "hidden" | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly contentStyle?: PrimitiveStyle | undefined;
  /**
   * The width that the content needs at least, such as a wide table. A scroll view of React Native
   * only scrolls one way, so content that scrolls both ways goes into a second one there.
   */
  readonly minContentWidth?: number | undefined;
  readonly id?: string | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly tabIndex?: number | undefined;
  readonly testId?: string | undefined;
  readonly onScroll?: ((metrics: ScrollMetrics) => void) | undefined;
  readonly children?: ReactNode | undefined;
}
