import type { ReactNode } from "react";

import type { AnchoredPanelPosition } from "../../../types/anchored_panel_position.js";

export interface AnchoredPanelProps {
  /** Result of `useAnchoredPanel`. */
  readonly position: AnchoredPanelPosition;
  /** The panel only accompanies something outside of it, such as the text box of a combobox. */
  readonly passive?: boolean | undefined;
  /**
   * A press in the panel leaves the focus where it is, unless it is on a text field. Set it when
   * the control handles the keys of its panel. Panels that are `passive` always do this.
   */
  readonly keepsFocus?: boolean | undefined;
  /**
   * Closes the panel on React Native, when the user presses beside it or uses the back button. A
   * `passive` panel closes together with what it accompanies.
   */
  readonly onRequestClose?: (() => void) | undefined;
  readonly children?: ReactNode | undefined;
}
