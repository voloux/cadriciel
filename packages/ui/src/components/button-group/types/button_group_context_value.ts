import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "../../button/index.js";
import type { ButtonGroupPosition } from "./button_group_position.js";

export interface ButtonGroupContextValue {
  readonly orientation: "horizontal" | "vertical";
  readonly attached: boolean;
  /** Set for each child of an attached group. */
  readonly position?: ButtonGroupPosition | undefined;
  readonly size?: ButtonSize | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly reportSelectedElement?: ((element: unknown, selected: boolean) => void) | undefined;
}
