import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { KeyValueItem } from "./key_value_item.js";

export interface KeyValueListProps {
  readonly items: readonly KeyValueItem[];
  readonly columns?: 1 | 2 | 3 | 4 | undefined;
  readonly dividers?: boolean | undefined;
  readonly onCopy?: ((key: string, value: string) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
