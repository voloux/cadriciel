import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { FloatingActionButtonAction } from "./floating_action_button_action.js";
import type { FloatingActionButtonPosition } from "./floating_action_button_position.js";

export interface FloatingActionButtonProps {
  readonly icon: ReactNode;
  readonly label?: string | undefined;
  readonly extended?: boolean | undefined;
  readonly collapsed?: boolean | undefined;
  readonly actions?: readonly FloatingActionButtonAction[] | undefined;
  readonly position?: FloatingActionButtonPosition | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly loading?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly accessibleDisabled?: boolean | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
