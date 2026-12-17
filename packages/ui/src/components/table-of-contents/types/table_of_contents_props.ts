import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TableOfContentsItem } from "./table_of_contents_item.js";

export interface TableOfContentsProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly items: readonly TableOfContentsItem[];
  readonly activeId?: string | undefined;
  readonly onSelect?: ((id: string, item: TableOfContentsItem) => void) | undefined;
  readonly title?: string | undefined;
  readonly compact?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
