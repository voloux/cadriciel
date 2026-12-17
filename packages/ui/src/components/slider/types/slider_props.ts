import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface SliderProps {
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly value?: number | undefined;
  readonly defaultValue?: number | undefined;
  readonly onChange?: ((value: number) => void) | undefined;
  readonly disabled?: boolean | undefined;
  readonly showTicks?: boolean | undefined;
  readonly showValueTooltip?: boolean | undefined;
  readonly formatValue?: ((value: number) => string) | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
