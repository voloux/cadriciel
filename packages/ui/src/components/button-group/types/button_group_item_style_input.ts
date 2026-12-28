import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { CompiledTokenSet, SchemeTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { ButtonGroupContextValue } from "./button_group_context_value.js";

export interface ButtonGroupItemStyleInput {
  readonly group: ButtonGroupContextValue | null;
  readonly tokens: CompiledTokenSet;
  readonly schemeTokens: SchemeTokenSet;
  readonly emphasis: SurfaceEmphasis;
  readonly tone: SemanticTone;
  /** Corner radius the button has outside of a group. */
  readonly radius: number;
  /** Height of the button. Its corners in a group never get larger than half of it. */
  readonly height: number;
  /** Fill and label color that replace the surface's own, from `defaults.tokens.buttonBg`. */
  readonly fill?:
    | { readonly backgroundColor?: string | undefined; readonly color?: string | undefined }
    | undefined;
  /** Hovered, pressed, or focused: drawn above its neighbors so its whole edge shows. */
  readonly isActive: boolean;
}
