import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SemanticTone } from "@voloux/tokens";

import type { ChipVariant } from "./chip-variant.js";

export interface ChipProps {
  readonly label: string;
  readonly variant?: ChipVariant | undefined;
  readonly selected?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly leadingIcon?: ReactNode | undefined;
  readonly onPress?: (() => void) | undefined;
  readonly onRemove?: (() => void) | undefined;
  readonly removeAriaLabel?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
