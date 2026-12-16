import type { ReactNode } from "react";

export interface PortalPrimitiveProps {
  readonly disabled?: boolean | undefined;
  readonly containerId?: string | undefined;
  readonly visible?: boolean | undefined;
  /**
   * The z-index this overlay's content is positioned at (for example `layout.zIndex.modal`).
   * Portals nested inside it are lifted to at least this layer, so a menu, popover, or tooltip
   * opened from within a dialog is never hidden behind the dialog. Web only.
   */
  readonly layer?: number | undefined;
  readonly onRequestClose?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
