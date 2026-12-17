import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { IconButtonShape } from "./icon_button_shape.js";

export interface IconButtonRadiusInput {
  readonly tokens: CompiledTokenSet;
  readonly dimension: number;
  readonly shape: IconButtonShape;
  readonly borderRadiusCap?: number | undefined;
}
