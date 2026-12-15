import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

interface ScrollMetrics {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly contentWidth: number;
  readonly contentHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
}

export interface ScrollViewPrimitiveProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly horizontal?: boolean | undefined;
  readonly showScrollIndicator?: boolean | undefined;
  readonly scrollbar?: "native" | "overlay-thin" | "hidden" | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly contentStyle?: PrimitiveStyle | undefined;
  readonly id?: string | undefined;
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly tabIndex?: number | undefined;
  readonly testId?: string | undefined;
  readonly onScroll?: ((metrics: ScrollMetrics) => void) | undefined;
  readonly children?: ReactNode | undefined;
}
