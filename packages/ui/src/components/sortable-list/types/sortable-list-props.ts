import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SortableItem } from "./sortable-item.js";

export interface SortableListProps {
  readonly items: readonly SortableItem[];
  readonly onReorder: (items: readonly SortableItem[], fromIndex: number, toIndex: number) => void;
  readonly orientation?: "vertical" | "horizontal" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
