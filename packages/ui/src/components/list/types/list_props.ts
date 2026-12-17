import type { ReactNode, Ref } from "react";

import type { SelectionMode } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ListSection } from "./list_section.js";

export interface ListProps<T = unknown> {
  readonly items?: readonly T[] | undefined;
  readonly sections?: ReadonlyArray<ListSection<T>> | undefined;
  readonly itemHeight?: number | undefined;
  readonly viewportHeight?: number | undefined;
  readonly overscan?: number | undefined;
  readonly horizontal?: boolean | undefined;
  readonly inset?: boolean | undefined;
  readonly selectionMode?: SelectionMode | undefined;
  readonly selectedKeys?: readonly string[] | undefined;
  readonly defaultSelectedKeys?: readonly string[] | undefined;
  readonly onSelectionChange?: ((selectedKeys: readonly string[]) => void) | undefined;
  readonly refreshing?: boolean | undefined;
  readonly onRefresh?: (() => void) | undefined;
  readonly onEndReached?: (() => void) | undefined;
  readonly endReachedThreshold?: number | undefined;
  readonly getItemKey?: ((item: T, index: number) => string) | undefined;
  readonly renderItem: (item: T, index: number) => ReactNode;
  readonly emptyState?: ReactNode | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
