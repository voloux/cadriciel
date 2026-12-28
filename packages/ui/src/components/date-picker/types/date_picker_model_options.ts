export interface DatePickerModelOptions {
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  readonly minDate?: string | undefined;
  readonly maxDate?: string | undefined;
  readonly disabledDates?: readonly string[] | undefined;
  readonly todayDate?: string | undefined;
  readonly timeZone?: string | undefined;
}
