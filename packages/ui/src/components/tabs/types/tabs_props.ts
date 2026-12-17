import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { TabItem } from "./tab_item.js";
import type { TabsVariant } from "./tabs_variant.js";

export interface TabsProps<TValue extends string = string> {
  readonly items: ReadonlyArray<TabItem<TValue>>;
  readonly value?: TValue | undefined;
  readonly defaultValue?: TValue | undefined;
  readonly onChange?: ((value: TValue) => void) | undefined;
  readonly variant?: TabsVariant | undefined;
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly reorderable?: boolean | undefined;
  readonly onReorder?: ((nextOrder: readonly TValue[]) => void) | undefined;
  readonly swipeable?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
