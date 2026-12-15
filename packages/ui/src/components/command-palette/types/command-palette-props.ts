import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CommandPaletteItem } from "./command-palette-item.js";

export interface CommandPaletteProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly open: boolean;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly items: readonly CommandPaletteItem[];
  readonly recentIds?: readonly string[] | undefined;
  readonly onSelect?: ((item: CommandPaletteItem) => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly emptyMessage?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly portalDisabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
