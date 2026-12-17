import type { ElectronAdapter, OpenChangeDetails } from "@voloux/ui/core";

import type { ContextMenuItem } from "./context_menu_item.js";

export interface ContextMenuSyncOptions {
  readonly items: readonly ContextMenuItem[];
  readonly controlledOpen?: boolean | undefined;
  readonly disabled: boolean;
  readonly useNativeMenu: boolean;
  readonly electronAdapter?: ElectronAdapter | null | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly onSelect?: ((itemId: string) => void) | undefined;
}
