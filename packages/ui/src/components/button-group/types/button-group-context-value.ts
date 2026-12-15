import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "../../button/types/button-size.js";

export interface ButtonGroupContextValue {
  readonly orientation: "horizontal" | "vertical";
  readonly attached: boolean;
  readonly size?: ButtonSize | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly reportSelectedElement?: ((element: unknown, selected: boolean) => void) | undefined;
}
