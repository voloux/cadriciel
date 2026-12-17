import type { TimeHourFormat } from "./time_hour_format.js";

export interface TimePickerModelOptions {
  readonly hours?: number | undefined;
  readonly minutes?: number | undefined;
  readonly seconds?: number | undefined;
  readonly hourFormat?: TimeHourFormat | undefined;
  readonly minuteStep?: number | undefined;
  readonly secondStep?: number | undefined;
}
