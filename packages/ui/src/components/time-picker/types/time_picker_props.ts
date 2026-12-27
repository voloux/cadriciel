import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { TimeHourFormat } from "./time_hour_format.js";
import type { TimeValue } from "./time_value.js";

export interface TimePickerProps {
  readonly hours?: number | undefined;
  readonly minutes?: number | undefined;
  readonly seconds?: number | undefined;
  readonly hourFormat?: TimeHourFormat | undefined;
  readonly minuteStep?: number | undefined;
  readonly secondStep?: number | undefined;
  readonly showSeconds?: boolean | undefined;
  readonly locale?: string | undefined;
  /** Without effect, because a time without a date is the same in every zone. */
  readonly timeZone?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((value: TimeValue) => void) | undefined;
}
