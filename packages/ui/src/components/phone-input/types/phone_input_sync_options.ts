import type { PhoneCountry } from "./phone_country.js";
import type { PhoneInputChange } from "./phone_input_change.js";

export interface PhoneInputSyncOptions {
  readonly controlledValue: boolean;
  readonly value?: string | undefined;
  readonly controlledCountryCode: boolean;
  readonly countryCode?: string | undefined;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly onChange?:
    | ((formatted: string, e164: string | null, details: PhoneInputChange) => void)
    | undefined;
  readonly onCountryChange?: ((country: PhoneCountry) => void) | undefined;
}
