import type { PhoneCountry } from "./phone_country.js";

/** What people have typed or pasted into the field. */
export interface PhoneEntry {
  readonly country: PhoneCountry;
  /** The number as the field shows it, next to the calling code of `country`. */
  readonly formatted: string;
  /** Whether the calling code of `country` was a part of the text. */
  readonly namesCountry: boolean;
}
