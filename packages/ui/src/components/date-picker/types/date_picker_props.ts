import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

export interface DatePickerProps {
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  readonly minDate?: string | undefined;
  readonly maxDate?: string | undefined;
  readonly disabledDates?: readonly string[] | undefined;
  readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  readonly locale?: string | undefined;
  readonly calendar?: string | undefined;
  readonly timeZone?: string | undefined;
  readonly segmented?: boolean | undefined;
  readonly placeholder?: string | undefined;
  readonly todayDate?: string | undefined;
  readonly presets?: ReadonlyArray<{ readonly label: string; readonly value: string }> | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onChange?: ((isoDate: string | null) => void) | undefined;
}
