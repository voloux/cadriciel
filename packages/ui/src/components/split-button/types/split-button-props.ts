import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ButtonSize } from "../../button/types/button-size.js";
import type { SplitButtonMenuItem } from "./split-button-menu-item.js";

export interface SplitButtonProps {
  readonly label: string;
  readonly onPress?: (() => void) | undefined;
  readonly menuItems: readonly SplitButtonMenuItem[];
  readonly onSelectMenuItem?: ((id: string) => void) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly size?: ButtonSize | undefined;
  readonly loading?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly menuAriaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
