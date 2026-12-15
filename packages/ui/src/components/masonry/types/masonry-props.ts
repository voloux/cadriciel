import type { ReactNode, Ref } from "react";

import type { BoxProps, PrimitiveStyle } from "@voloux/ui/primitives";

import type { MasonryItem } from "./masonry-item.js";

export interface MasonryProps {
  readonly columns?: number | undefined;
  readonly gap?: number | string | undefined;
  readonly items?: readonly MasonryItem[] | undefined;
  readonly as?: BoxProps["as"];
  readonly role?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly children?: ReactNode | undefined;
}
