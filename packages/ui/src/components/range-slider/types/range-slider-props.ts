import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface RangeSliderProps {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly minGap?: number | undefined;
  readonly value?: readonly [number, number] | undefined;
  readonly defaultValue?: readonly [number, number] | undefined;
  readonly onChange?: ((value: readonly [number, number]) => void) | undefined;
  readonly disabled?: boolean | undefined;
  readonly showValueTooltip?: boolean | undefined;
  readonly formatValue?: ((value: number) => string) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaLabelStart?: string | undefined;
  readonly ariaLabelEnd?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
