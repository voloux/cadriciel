import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DropdownMenuItem } from "./dropdown-menu-item.js";

export interface DropdownMenuProps {
  readonly trigger: ReactNode;
  readonly items: readonly DropdownMenuItem[];
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly onSelect?: ((itemId: string) => void) | undefined;
  readonly align?: "start" | "end" | undefined;
  readonly disabled?: boolean | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
