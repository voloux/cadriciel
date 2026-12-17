import type { Ref } from "react";

import type { OpenChangeDetails } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CommandPaletteItem } from "./command_palette_item.js";

export interface CommandPaletteProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly items: readonly CommandPaletteItem[];
  readonly onAsyncSearch?:
    | ((query: string, signal: AbortSignal) => Promise<readonly CommandPaletteItem[]>)
    | undefined;
  readonly asyncDebounceMs?: number | undefined;
  readonly loadingMessage?: string | undefined;
  readonly errorMessage?: string | undefined;
  readonly enableShortcut?: boolean | undefined;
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
