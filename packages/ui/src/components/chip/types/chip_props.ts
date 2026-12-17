import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ChipVariant } from "./chip_variant.js";

export interface ChipProps {
  readonly label: string;
  readonly variant?: ChipVariant | undefined;
  readonly selected?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly accessibleDisabled?: boolean | undefined;
  readonly leadingIcon?: ReactNode | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly onRemove?: (() => void) | undefined;
  readonly removeAriaLabel?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
