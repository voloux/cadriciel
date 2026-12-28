import type { ReactNode } from "react";

export interface AnchorLayerPrimitiveProps {
  /**
   * The panel is attached to the edges of the window instead of its parent element. On React Native
   * its positions then count from the edges of the screen, as `position: "fixed"` does on the web.
   */
  readonly sheet?: boolean | undefined;
  /**
   * The panel only accompanies something outside of it, such as the text box of a combobox or a
   * hovered button. A window of its own would take over the keyboard and every touch on React
   * Native, so the panel stays in the view tree there.
   */
  readonly passive?: boolean | undefined;
  /** Called on React Native when the user presses beside the panel or uses the back button. */
  readonly onRequestClose?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
