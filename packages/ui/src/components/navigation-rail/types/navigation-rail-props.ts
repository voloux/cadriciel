import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { NavigationRailItem } from "./navigation-rail-item.js";

export interface NavigationRailProps {
  readonly items: readonly NavigationRailItem[];
  readonly activeId: string;
  readonly onSelect: (id: string) => void;
  readonly expanded?: boolean | undefined;
  readonly defaultExpanded?: boolean | undefined;
  readonly onExpandedChange?: ((expanded: boolean) => void) | undefined;
  readonly headerSlot?: ReactNode | undefined;
  readonly footerSlot?: ReactNode | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly ref?: Ref<unknown> | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
