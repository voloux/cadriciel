import type { DateRangeValue } from "./date_range_value.js";

export interface DateRangePickerModelOptions {
  readonly value?: DateRangeValue | undefined;
  readonly defaultValue?: DateRangeValue | undefined;
  readonly referenceDate?: string | undefined;
  readonly timeZone?: string | undefined;
  readonly minDate?: string | undefined;
  readonly maxDate?: string | undefined;
}
