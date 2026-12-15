import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CarouselSlide } from "./carousel-slide.js";

export interface CarouselProps {
  readonly slides: readonly CarouselSlide[];
  readonly initialIndex?: number | undefined;
  readonly index?: number | undefined;
  readonly onIndexChange?: ((index: number) => void) | undefined;
  readonly loop?: boolean | undefined;
  readonly autoPlayMs?: number | undefined;
  readonly showControls?: boolean | undefined;
  readonly showIndicators?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
