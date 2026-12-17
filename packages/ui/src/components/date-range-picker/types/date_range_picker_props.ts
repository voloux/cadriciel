import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { DateRangePreset } from "./date_range_preset.js";
import type { DateRangeValue } from "./date_range_value.js";

export interface DateRangePickerProps {
  readonly value?: DateRangeValue | undefined;
  readonly defaultValue?: DateRangeValue | undefined;
  readonly presets?: readonly DateRangePreset[] | undefined;
  readonly referenceDate?: string | undefined;
  readonly minDate?: string | undefined;
  readonly maxDate?: string | undefined;
  readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  readonly locale?: string | undefined;
  readonly calendar?: string | undefined;
  readonly timeZone?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((range: DateRangeValue) => void) | undefined;
}
