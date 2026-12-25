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
  /**
   * When true (default, subject to `config.layout.topLayer`), promotes the portal root to the
   * browser Top Layer via `popover="manual"` when supported, with deterministic fixed-stacking
   * fallback.
   */
  readonly useTopLayer?: boolean | undefined;
  /**
   * When true, renders portal children inline during SSR before client hydration mounts the portal
   * target. Defaults to true for backwards compatibility.
   */
  readonly ssrInline?: boolean | undefined;
  /**
   * Leaves the app below the content usable on React Native, where a portal otherwise opens a
   * window that takes every touch and closes the keyboard. For content that nobody has to answer,
   * such as a notification. The root `VolouxProvider` draws it, so React contexts that are provided
   * further inside do not reach it.
   */
  readonly passThrough?: boolean | undefined;
  /**
   * Called on React Native, where the portal covers the screen, when the user presses beside its
   * content or uses the back button.
   */
  readonly onRequestClose?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
