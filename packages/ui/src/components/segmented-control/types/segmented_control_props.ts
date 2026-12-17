import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { SegmentedControlOption } from "./segmented_control_option.js";

export interface SegmentedControlProps<TValue extends string = string> {
  readonly options: ReadonlyArray<SegmentedControlOption<TValue>>;
  readonly value?: TValue | undefined;
  readonly defaultValue?: TValue | undefined;
  readonly onChange?: ((value: TValue) => void) | undefined;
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
