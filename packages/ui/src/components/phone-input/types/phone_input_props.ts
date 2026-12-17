import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PhoneCountry } from "./phone_country.js";
import type { PhoneInputChange } from "./phone_input_change.js";

export interface PhoneInputProps {
  readonly ref?: Ref<unknown> | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly countryCode?: string | undefined;
  readonly defaultCountryCode?: string | undefined;
  readonly countries?: readonly PhoneCountry[] | undefined;
  readonly onChange?:
    | ((formatted: string, e164: string | null, details: PhoneInputChange) => void)
    | undefined;
  readonly onCountryChange?: ((country: PhoneCountry) => void) | undefined;
  readonly placeholder?: string | undefined;
  readonly searchPlaceholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
