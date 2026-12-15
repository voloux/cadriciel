import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { TabItem } from "./tab-item.js";
import type { TabsVariant } from "./tabs-variant.js";

export interface TabsProps {
  readonly items: readonly TabItem[];
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly variant?: TabsVariant | undefined;
  readonly orientation?: "horizontal" | "vertical" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly reorderable?: boolean | undefined;
  readonly onReorder?: ((nextOrder: readonly string[]) => void) | undefined;
  readonly swipeable?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
