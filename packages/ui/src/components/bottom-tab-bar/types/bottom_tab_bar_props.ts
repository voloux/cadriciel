import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { BottomTabItem } from "./bottom_tab_item.js";

export interface BottomTabBarProps {
  readonly items: readonly BottomTabItem[];
  readonly activeId: string;
  readonly onSelect: (id: string) => void;
  readonly onReselect?: ((id: string) => void) | undefined;
  readonly onLongPress?: ((id: string) => void) | undefined;
  readonly floating?: boolean | undefined;
  readonly safeArea?: boolean | undefined;
  readonly showLabels?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
