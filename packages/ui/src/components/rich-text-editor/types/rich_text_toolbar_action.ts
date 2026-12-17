import type { BootstrapIconName } from "@voloux/ui/primitives";

import type { RichTextToolbarActionId } from "./rich_text_toolbar_action_id.js";

export interface RichTextToolbarAction {
  readonly id: RichTextToolbarActionId;
  readonly label: string;
  readonly icon: BootstrapIconName;
  /** Shortcut in `Mod+Shift+Key` notation; `Mod` is Command on Apple platforms, Control elsewhere. */
  readonly shortcut?: string | undefined;
  /** Toolbar group; a separator renders between groups. */
  readonly group: number;
  /** Whether the compact toolbar includes this action. */
  readonly compact: boolean;
}
