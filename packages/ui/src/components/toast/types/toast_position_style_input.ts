import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ToastPosition } from "./toast_position.js";

export interface ToastPositionStyleInput {
  readonly tokens: CompiledTokenSet;
  readonly position: ToastPosition;
  readonly zIndex?: number | undefined;
}
