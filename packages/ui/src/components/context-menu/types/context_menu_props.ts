import type { ReactNode, Ref } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ContextMenuItem } from "./context_menu_item.js";

export interface ContextMenuProps {
  readonly trigger: ReactNode;
  readonly items: readonly ContextMenuItem[];
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly onSelect?: ((itemId: string) => void) | undefined;
  readonly disabled?: boolean | undefined;
  readonly useNativeMenu?: boolean | undefined;
  readonly outsidePressMode?: "pass-through" | "consume" | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
