import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TimelineItem } from "./timeline_item.js";

export interface TimelineProps {
  readonly items: readonly TimelineItem[];
  readonly orientation?: "vertical" | "horizontal" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
