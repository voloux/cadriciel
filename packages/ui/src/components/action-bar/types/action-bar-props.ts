import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ActionBarItem } from "./action-bar-item.js";

export interface ActionBarProps {
  readonly selectedCount: number;
  readonly actions: readonly ActionBarItem[];
  readonly onClear: () => void;
  readonly clearLabel?: string | undefined;
  readonly selectionLabel?: ((count: number) => string) | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
