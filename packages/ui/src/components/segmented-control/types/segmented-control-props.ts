import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { SegmentedControlOption } from "./segmented-control-option.js";

export interface SegmentedControlProps {
  readonly options: readonly SegmentedControlOption[];
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly fullWidth?: boolean | undefined;
  readonly size?: "sm" | "md" | "lg" | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
