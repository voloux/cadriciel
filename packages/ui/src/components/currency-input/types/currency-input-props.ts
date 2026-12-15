import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceEmphasis } from "@voloux/ui/surface";

export interface CurrencyInputProps {
  readonly minorUnits?: number | undefined;
  readonly defaultMinorUnits?: number | undefined;
  readonly onChangeMinorUnits?: ((minorUnits: number) => void) | undefined;
  readonly currency?: string | undefined;
  readonly currencies?: readonly string[] | undefined;
  readonly onCurrencyChange?: ((currency: string) => void) | undefined;
  readonly locale?: string | undefined;
  readonly minorUnitExponent?: number | undefined;
  readonly allowNegative?: boolean | undefined;
  readonly scrubbable?: boolean | undefined;
  readonly placeholder?: string | undefined;
  readonly invalid?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly required?: boolean | undefined;
  readonly emphasis?: SurfaceEmphasis | undefined;
  readonly name?: string | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
