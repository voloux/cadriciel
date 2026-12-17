import type { ReactNode, Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { RatingFillState } from "./rating_fill_state.js";

export interface RatingProps {
  readonly value?: number | undefined;
  readonly defaultValue?: number | undefined;
  readonly max?: number | undefined;
  readonly allowHalf?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onChange?: ((value: number) => void) | undefined;
  readonly renderIcon?: ((state: RatingFillState, starNumber: number) => ReactNode) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly size?: number | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
